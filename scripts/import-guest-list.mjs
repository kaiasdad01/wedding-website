// One-shot production seeding: replace demo data with the real guest list.
//
//   node scripts/import-guest-list.mjs <path-to-rsvp-import.csv>
//
// What it does, in order:
//   1. Renames the three RSVP event records to their real names/times and
//      deletes the demo-only `welcome-lunch` event.
//   2. Wipes ALL Party / Guest / Attendance / ChildAttendance records
//      (everything in those tables is seeded demo data).
//   3. Imports the CSV: one Party per invite (with a fresh editToken) and
//      one Guest per row. NAMES ONLY — no addresses, emails, or phones.
//      Rows missing a last name are skipped and reported; fix the CSV and
//      re-run (or use the /admin import, which upserts) to add them later.
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const API_ORIGIN = 'https://api.airtable.com/v0';
const TABLES = { party: 'Party', guest: 'Guest', event: 'Event', attendance: 'Attendance', childAttendance: 'ChildAttendance' };

const REAL_EVENTS = {
  'welcome-drinks': { name: 'Welcome Event', day: 'Thursday', date: '2026-09-24', time: '6:00pm — 10:00pm', venue: 'Limelight Hotel', allowsChildren: true },
  'wedding-reception': { name: 'Wedding Celebration', day: 'Friday', date: '2026-09-25', time: '5:00pm — 10:00pm', venue: 'Lyons Farmette', allowsChildren: false },
  'brewery-day': { name: 'One More Round', day: 'Saturday', date: '2026-09-26', time: '1:00pm — 4:00pm', venue: 'Wild Provisions Beer Project', allowsChildren: true },
};
const DELETE_EVENTS = ['welcome-lunch'];

// --- env ---------------------------------------------------------------
for (const file of ['.env.local', '.env']) {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) continue;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    process.env[match[1]] ??= match[2].replace(/^['"]|['"]$/g, '');
  }
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

const apiKey = requireEnv('AIRTABLE_API_KEY');
const baseId = requireEnv('AIRTABLE_BASE_ID').match(/app[A-Za-z0-9]{14}/)?.[0];
if (!baseId) throw new Error('AIRTABLE_BASE_ID must contain an app... id.');

// --- airtable helpers ----------------------------------------------------
async function airtableRequest(tableName, init, params) {
  const url = new URL(`${API_ORIGIN}/${baseId}/${encodeURIComponent(tableName)}`);
  params?.forEach((value, key) => url.searchParams.append(key, value));
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`${tableName}: ${body?.error?.message ?? body?.error?.type ?? response.statusText}`);
  }
  return body;
}

async function listAll(tableName) {
  const records = [];
  let offset;
  do {
    const params = new URLSearchParams();
    if (offset) params.set('offset', offset);
    const body = await airtableRequest(tableName, { method: 'GET' }, params);
    records.push(...body.records);
    offset = body.offset;
  } while (offset);
  return records;
}

async function createRecordsReturning(tableName, records) {
  const created = [];
  for (let i = 0; i < records.length; i += 10) {
    const batch = records.slice(i, i + 10);
    const body = await airtableRequest(tableName, {
      method: 'POST',
      body: JSON.stringify({ records: batch, typecast: true }),
    });
    created.push(...body.records);
  }
  return created;
}

async function updateRecords(tableName, records) {
  for (let i = 0; i < records.length; i += 10) {
    await airtableRequest(tableName, {
      method: 'PATCH',
      body: JSON.stringify({ records: records.slice(i, i + 10), typecast: true }),
    });
  }
}

async function deleteRecords(tableName, ids) {
  for (let i = 0; i < ids.length; i += 10) {
    const params = new URLSearchParams();
    ids.slice(i, i + 10).forEach((id) => params.append('records[]', id));
    await airtableRequest(tableName, { method: 'DELETE' }, params);
  }
}

// --- csv ------------------------------------------------------------------
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') { field += '"'; i += 1; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

// --- main -------------------------------------------------------------------
const csvPath = process.argv[2];
if (!csvPath) throw new Error('Usage: node scripts/import-guest-list.mjs <rsvp-import.csv>');

const table = parseCsv(readFileSync(csvPath, 'utf8'));
const header = table[0].map((h) => h.trim().toLowerCase());
const col = (name) => header.indexOf(name);
for (const required of ['party_id', 'party_display_name', 'first_name', 'last_name', 'invited_events']) {
  if (col(required) === -1) throw new Error(`CSV is missing the ${required} column.`);
}

const skipped = [];
const rows = [];
for (const cells of table.slice(1)) {
  const get = (name) => (cells[col(name)] ?? '').trim();
  const row = {
    partyId: get('party_id'),
    displayName: get('party_display_name'),
    firstName: get('first_name'),
    lastName: get('last_name'),
    aliases: col('aliases') === -1 ? '' : get('aliases'),
    invitedEvents: get('invited_events').split(';').map((e) => e.trim()).filter(Boolean),
    isPlusOne: /^(1|true|yes|y)$/i.test(col('is_plus_one') === -1 ? '' : get('is_plus_one')),
  };
  if (!row.partyId || !row.firstName || !row.lastName) {
    skipped.push(`${row.partyId || '?'} — ${row.firstName || '?'} ${row.lastName || '(no last name)'}`);
    continue;
  }
  rows.push(row);
}

console.log(`CSV: ${rows.length} guests ready, ${skipped.length} skipped.`);

// 1. Events: rename to the real ones, delete demo-only extras.
const eventRecords = await listAll(TABLES.event);
const eventBySlug = new Map(eventRecords.map((r) => [r.fields.id, r]));
const eventUpdates = [];
for (const [slug, fields] of Object.entries(REAL_EVENTS)) {
  const record = eventBySlug.get(slug);
  if (!record) throw new Error(`Expected event '${slug}' not found in Airtable.`);
  eventUpdates.push({ id: record.id, fields });
}
await updateRecords(TABLES.event, eventUpdates);
const eventsToDelete = DELETE_EVENTS.map((slug) => eventBySlug.get(slug)?.id).filter(Boolean);
await deleteRecords(TABLES.event, eventsToDelete);
console.log(`Events: updated ${eventUpdates.length}, deleted ${eventsToDelete.length}.`);

// 2. Wipe demo parties/guests/answers.
for (const tableName of [TABLES.attendance, TABLES.childAttendance, TABLES.guest, TABLES.party]) {
  const records = await listAll(tableName);
  await deleteRecords(tableName, records.map((r) => r.id));
  console.log(`Cleared ${tableName}: ${records.length} records.`);
}

// 3. Import parties + guests (names only).
const partyOrder = [];
const partyRows = new Map();
for (const row of rows) {
  if (!partyRows.has(row.partyId)) {
    partyRows.set(row.partyId, []);
    partyOrder.push(row.partyId);
  }
  partyRows.get(row.partyId).push(row);
}

const unknownEvents = new Set();
const partyCreates = partyOrder.map((partyId) => {
  const group = partyRows.get(partyId);
  const invitedEventIds = [];
  for (const slug of group[0].invitedEvents) {
    const record = eventBySlug.get(slug);
    if (record && !DELETE_EVENTS.includes(slug)) invitedEventIds.push(record.id);
    else unknownEvents.add(slug);
  }
  return {
    fields: {
      id: partyId,
      displayName: group[0].displayName || `${group[0].firstName} ${group[0].lastName}`.trim(),
      invitedEventIds,
      editToken: randomUUID(),
    },
  };
});

const createdParties = await createRecordsReturning(TABLES.party, partyCreates);
const partyRecordId = new Map(createdParties.map((r) => [r.fields.id, r.id]));

const guestCreates = rows.map((row) => ({
  fields: {
    // `id` is the table's primary field — a display label, not an identifier.
    id: `${row.firstName} ${row.lastName}`.trim(),
    party: [partyRecordId.get(row.partyId)],
    firstName: row.firstName,
    lastName: row.lastName,
    aliases: row.aliases,
    isPlusOne: row.isPlusOne,
  },
}));
await createRecordsReturning(TABLES.guest, guestCreates);

console.log(`Imported ${createdParties.length} parties and ${guestCreates.length} guests.`);
if (unknownEvents.size) console.log('Unknown event keys (not linked):', [...unknownEvents].join(', '));
if (skipped.length) {
  console.log('\nSkipped rows (fill in last names, then re-import via /admin):');
  for (const line of skipped) console.log(`  - ${line}`);
}
