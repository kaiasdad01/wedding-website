// CSV parsing for the guided guest-list import and venue exports (Slice 5).
// Pure: parsing, row validation, and the upsert plan are all testable. The
// import endpoint executes the plan against Airtable; the export endpoint
// formats the per-event CSV string.
import type {
  RsvpAttendance,
  RsvpChildAttendance,
  RsvpEvent,
  RsvpGuest,
  RsvpParty,
} from './airtable';

// --- Minimal RFC-4180-ish CSV parser (quoted fields, embedded commas/quotes) ---
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export interface ImportRow {
  partyId: string;
  partyDisplayName: string;
  firstName: string;
  lastName: string;
  aliases: string;
  invitedEvents: string[];
  isPlusOne: boolean;
  email: string;
}

const HEADER_ALIASES: Record<string, keyof ImportRow | 'invited_events'> = {
  party_id: 'partyId',
  party_display_name: 'partyDisplayName',
  first_name: 'firstName',
  last_name: 'lastName',
  aliases: 'aliases',
  invited_events: 'invited_events',
  is_plus_one: 'isPlusOne',
  email: 'email',
};

function truthy(value: string): boolean {
  return /^(1|true|yes|y)$/i.test(value.trim());
}

export interface ParsedImport {
  rows: ImportRow[];
  errors: Array<{ line: number; message: string }>;
}

export function parseImportCsv(text: string): ParsedImport {
  const table = parseCsv(text);
  const errors: Array<{ line: number; message: string }> = [];
  if (table.length === 0) {
    return { rows: [], errors: [{ line: 0, message: 'The file is empty.' }] };
  }

  const header = table[0].map((h) => h.trim().toLowerCase());
  const index: Partial<Record<string, number>> = {};
  header.forEach((name, i) => {
    const key = HEADER_ALIASES[name];
    if (key) index[key] = i;
  });

  for (const required of ['partyId', 'firstName', 'lastName'] as const) {
    if (index[required] === undefined) {
      errors.push({ line: 1, message: `Missing required column for ${required}.` });
    }
  }
  if (errors.length) return { rows: [], errors };

  const rows: ImportRow[] = [];
  for (let r = 1; r < table.length; r += 1) {
    const cells = table[r];
    const get = (key: string) => {
      const i = index[key];
      return i === undefined ? '' : (cells[i] ?? '').trim();
    };

    const partyId = get('partyId');
    const firstName = get('firstName');
    const lastName = get('lastName');
    if (!partyId || !firstName || !lastName) {
      errors.push({ line: r + 1, message: 'Missing party_id, first_name, or last_name.' });
      continue;
    }

    rows.push({
      partyId,
      partyDisplayName: get('partyDisplayName'),
      firstName,
      lastName,
      aliases: get('aliases'),
      invitedEvents: get('invited_events')
        .split(';')
        .map((e) => e.trim())
        .filter(Boolean),
      isPlusOne: truthy(get('isPlusOne')),
      email: get('email'),
    });
  }

  return { rows, errors };
}

// --- Upsert plan -------------------------------------------------------------

export interface PartyUpsert {
  partyKey: string;
  existingRecordId: string | null;
  displayName: string;
  email: string;
  invitedEventRecordIds: string[];
  mintEditToken: boolean;
}

export interface GuestUpsert {
  partyKey: string;
  existingRecordId: string | null;
  firstName: string;
  lastName: string;
  aliases: string;
  isPlusOne: boolean;
}

export interface ImportPlan {
  parties: PartyUpsert[];
  guests: GuestUpsert[];
  unknownEvents: string[];
  summary: { partiesCreated: number; partiesUpdated: number; guestsCreated: number; guestsUpdated: number };
}

/**
 * Build an upsert plan from parsed rows. Groups guests by `partyId`, maps event
 * keys to Airtable record ids, matches existing parties by `id` and guests by
 * (party, first, last), and flags new parties for an editToken.
 */
export function buildImportPlan(
  rows: ImportRow[],
  existing: { parties: RsvpParty[]; guests: RsvpGuest[]; events: RsvpEvent[] },
): ImportPlan {
  const eventByKey = new Map(existing.events.map((e) => [e.eventId, e]));
  const partyByKey = new Map(existing.parties.map((p) => [p.partyId, p]));
  const unknownEvents = new Set<string>();

  const partyOrder: string[] = [];
  const partyRows = new Map<string, ImportRow[]>();
  for (const row of rows) {
    if (!partyRows.has(row.partyId)) {
      partyRows.set(row.partyId, []);
      partyOrder.push(row.partyId);
    }
    partyRows.get(row.partyId)!.push(row);
  }

  const parties: PartyUpsert[] = [];
  const guests: GuestUpsert[] = [];
  const summary = { partiesCreated: 0, partiesUpdated: 0, guestsCreated: 0, guestsUpdated: 0 };

  for (const partyKey of partyOrder) {
    const group = partyRows.get(partyKey)!;
    const first = group[0];
    const existingParty = partyByKey.get(partyKey) ?? null;

    const invitedEventRecordIds: string[] = [];
    for (const key of first.invitedEvents) {
      const event = eventByKey.get(key);
      if (event) invitedEventRecordIds.push(event.airtableId);
      else unknownEvents.add(key);
    }

    parties.push({
      partyKey,
      existingRecordId: existingParty?.airtableId ?? null,
      displayName: first.partyDisplayName || `${first.firstName} ${first.lastName}`.trim(),
      email: first.email || existingParty?.email || '',
      invitedEventRecordIds,
      mintEditToken: !existingParty || !existingParty.editToken,
    });
    if (existingParty) summary.partiesUpdated += 1;
    else summary.partiesCreated += 1;

    const existingPartyGuests = existingParty
      ? existing.guests.filter((g) => g.partyRecordId === existingParty.airtableId)
      : [];

    for (const row of group) {
      const match = existingPartyGuests.find(
        (g) =>
          g.firstName.toLowerCase() === row.firstName.toLowerCase() &&
          g.lastName.toLowerCase() === row.lastName.toLowerCase(),
      );
      guests.push({
        partyKey,
        existingRecordId: match?.airtableId ?? null,
        firstName: row.firstName,
        lastName: row.lastName,
        aliases: row.aliases,
        isPlusOne: row.isPlusOne,
      });
      if (match) summary.guestsUpdated += 1;
      else summary.guestsCreated += 1;
    }
  }

  return { parties, guests, unknownEvents: Array.from(unknownEvents), summary };
}

// --- Venue export ------------------------------------------------------------

export function toCsvValue(value: string | number): string {
  const str = String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

/** Venue-ready CSV for one event: attending guests with dietary, plus a kids row. */
export function buildVenueCsv(
  eventId: string,
  data: {
    parties: RsvpParty[];
    guests: RsvpGuest[];
    events: RsvpEvent[];
    attendance: RsvpAttendance[];
    childAttendance: RsvpChildAttendance[];
  },
): string {
  const event = data.events.find((e) => e.eventId === eventId);
  if (!event) return 'error\nUnknown event';

  const guestByRecordId = new Map(data.guests.map((g) => [g.airtableId, g]));
  const partyByRecordId = new Map(data.parties.map((p) => [p.airtableId, p]));

  const lines: string[] = ['Party,Guest,Dietary,Severity,Notes'];

  const attending = data.attendance
    .filter((a) => a.eventRecordId === event.airtableId && a.attending)
    .map((a) => {
      const guest = a.guestRecordId ? guestByRecordId.get(a.guestRecordId) : undefined;
      const party = a.partyRecordId ? partyByRecordId.get(a.partyRecordId) : undefined;
      return { guest, party };
    })
    .filter((x): x is { guest: RsvpGuest; party: RsvpParty | undefined } => Boolean(x.guest))
    .sort((a, b) => `${a.guest.lastName}`.localeCompare(`${b.guest.lastName}`));

  for (const { guest, party } of attending) {
    lines.push(
      [
        toCsvValue(party?.displayName ?? ''),
        toCsvValue(`${guest.firstName} ${guest.lastName}`.trim()),
        toCsvValue(guest.dietaryTags.join('; ')),
        toCsvValue(guest.dietarySeverity || ''),
        toCsvValue(guest.dietaryNote || ''),
      ].join(','),
    );
  }

  const kids = data.childAttendance
    .filter((c) => c.eventRecordId === event.airtableId)
    .reduce((sum, c) => sum + c.count, 0);
  if (kids > 0) {
    lines.push(['', toCsvValue(`+ ${kids} children`), '', '', ''].join(','));
  }

  return lines.join('\n');
}
