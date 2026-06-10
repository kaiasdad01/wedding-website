import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const API_ORIGIN = 'https://api.airtable.com/v0';

const TABLES = {
  party: 'Party',
  guest: 'Guest',
  event: 'Event',
};

const events = [
  {
    id: 'welcome-lunch',
    name: 'Welcome Lunch',
    day: 'Thursday',
    date: '2026-09-24',
    time: '12:00-3:00pm',
    venue: 'Marigold',
    allowsChildren: true,
    sortOrder: 10,
  },
  {
    id: 'welcome-drinks',
    name: 'Welcome Drinks',
    day: 'Thursday',
    date: '2026-09-24',
    time: '6:00-10:00pm',
    venue: 'Limelight Hotel',
    allowsChildren: true,
    sortOrder: 20,
  },
  {
    id: 'wedding-reception',
    name: 'Wedding Reception',
    day: 'Friday',
    date: '2026-09-25',
    time: '5:00-10:00pm',
    venue: 'Lyons Farmette',
    allowsChildren: false,
    sortOrder: 30,
  },
  {
    id: 'brewery-day',
    name: 'Brewery Day',
    day: 'Saturday',
    date: '2026-09-26',
    time: '1:00-4:00pm',
    venue: 'Wild Provisions Beer Project',
    allowsChildren: true,
    sortOrder: 40,
  },
];

const parties = [
  {
    displayName: 'The Dwyer Family',
    email: 'dwyer-family@example.com',
    invitedEventIds: ['welcome-drinks', 'wedding-reception', 'brewery-day'],
    guests: [
      {
        firstName: 'Christopher',
        lastName: 'Dwyer',
        aliases: 'Chris;Christopher Dwyer',
        dietaryTags: [],
        dietarySeverity: 'none',
        dietaryNote: '',
        isPlusOne: false,
      },
      {
        firstName: 'Caitlin',
        lastName: 'Dwyer',
        aliases: 'Kate;Caitlin Dwyer',
        dietaryTags: ['GF'],
        dietarySeverity: 'preference',
        dietaryNote: 'Gluten-free preferred.',
        isPlusOne: false,
      },
    ],
  },
  {
    displayName: 'The Ramirez Family',
    email: 'ramirez-family@example.com',
    invitedEventIds: ['welcome-drinks', 'wedding-reception', 'brewery-day'],
    guests: [
      {
        firstName: 'Elena',
        lastName: 'Ramirez',
        aliases: 'Lena;Elena Ramirez',
        dietaryTags: ['veg'],
        dietarySeverity: 'preference',
        dietaryNote: '',
        isPlusOne: false,
      },
      {
        firstName: 'Mateo',
        lastName: 'Ramirez',
        aliases: 'Matt Ramirez;Mateo Ramirez',
        dietaryTags: [],
        dietarySeverity: 'none',
        dietaryNote: '',
        isPlusOne: false,
      },
    ],
  },
  {
    displayName: 'Avery Brooks',
    email: 'avery.brooks@example.com',
    invitedEventIds: ['welcome-lunch', 'welcome-drinks', 'wedding-reception', 'brewery-day'],
    guests: [
      {
        firstName: 'Avery',
        lastName: 'Brooks',
        aliases: 'Aves;Avery Brooks',
        dietaryTags: ['nut allergy'],
        dietarySeverity: 'allergy',
        dietaryNote: 'Tree nut allergy.',
        isPlusOne: false,
      },
    ],
  },
  {
    displayName: 'Jordan Lee + Guest',
    email: 'jordan.lee@example.com',
    invitedEventIds: ['welcome-drinks', 'wedding-reception'],
    guests: [
      {
        firstName: 'Jordan',
        lastName: 'Lee',
        aliases: 'Jordy;Jordan Lee',
        dietaryTags: [],
        dietarySeverity: 'none',
        dietaryNote: '',
        isPlusOne: false,
      },
      {
        firstName: 'Guest',
        lastName: 'of Jordan Lee',
        aliases: '',
        dietaryTags: [],
        dietarySeverity: 'none',
        dietaryNote: '',
        isPlusOne: true,
      },
    ],
  },
];

loadDotEnvLocal();

function loadDotEnvLocal() {
  const envPath = resolve(process.cwd(), '.env.local');
  let file;

  try {
    file = readFileSync(envPath, 'utf8');
  } catch {
    return;
  }

  for (const line of file.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const rawValue = trimmed.slice(separator + 1).trim();
    const value = rawValue.replace(/^['"]|['"]$/g, '');

    process.env[key] ??= value;
  }
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required.`);
  }
  return value;
}

const apiKey = requireEnv('AIRTABLE_API_KEY');
const baseId = normalizeBaseId(requireEnv('AIRTABLE_BASE_ID'));

function normalizeBaseId(value) {
  const match = value.match(/app[A-Za-z0-9]{14}/);
  if (!match) {
    throw new Error('AIRTABLE_BASE_ID must include an Airtable base id starting with app.');
  }
  return match[0];
}

async function airtableRequest(tableName, init, params) {
  const url = new URL(`${API_ORIGIN}/${baseId}/${encodeURIComponent(tableName)}`);
  params?.forEach((value, key) => {
    url.searchParams.append(key, value);
  });

  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = body?.error?.message ?? body?.error?.type ?? response.statusText;
    throw new Error(`${tableName}: ${message}`);
  }

  return body;
}

async function createRecords(tableName, records) {
  const created = [];

  for (let index = 0; index < records.length; index += 10) {
    const batch = records.slice(index, index + 10);
    const response = await airtableRequest(tableName, {
      method: 'POST',
      body: JSON.stringify({ records: batch.map((fields) => ({ fields })) }),
    });
    created.push(...response.records);
  }

  return created;
}

function uuid() {
  return randomUUID();
}

async function assertEmptySeedTables() {
  if (process.env.ALLOW_RSVP_SEED_DUPLICATES === 'true') {
    return;
  }

  for (const tableName of Object.values(TABLES)) {
    const params = new URLSearchParams({ maxRecords: '1' });
    const response = await airtableRequest(tableName, undefined, params);
    if (response.records.length > 0) {
      throw new Error(
        `${tableName} already has records. Start with an empty RSVP base or set ALLOW_RSVP_SEED_DUPLICATES=true.`,
      );
    }
  }
}

await assertEmptySeedTables();

const createdEvents = await createRecords(TABLES.event, events);
const eventRecordIdsBySeedId = new Map(
  createdEvents.map((record) => [record.fields.id, record.id]),
);

function eventRecordIdsForParty(party) {
  return party.invitedEventIds.map((eventId) => {
    const recordId = eventRecordIdsBySeedId.get(eventId);
    if (!recordId) {
      throw new Error(`Could not find seeded Event record for ${eventId}.`);
    }
    return recordId;
  });
}

const createdParties = await createRecords(
  TABLES.party,
  parties.map((party) => ({
    id: uuid(),
    displayName: party.displayName,
    invitedEventIds: eventRecordIdsForParty(party),
    email: party.email,
    editToken: uuid(),
    submitted: false,
    songRequests: '',
    note: '',
  })),
);

const guestRecords = parties.flatMap((party, partyIndex) => {
  const partyRecord = createdParties[partyIndex];

  return party.guests.map((guest) => ({
    id: uuid(),
    party: [partyRecord.id],
    firstName: guest.firstName,
    lastName: guest.lastName,
    aliases: guest.aliases,
    dietaryTags: guest.dietaryTags,
    dietarySeverity: guest.dietarySeverity,
    dietaryNote: guest.dietaryNote,
    isPlusOne: guest.isPlusOne,
  }));
});

await createRecords(TABLES.guest, guestRecords);

console.log(`Seeded ${events.length} events, ${parties.length} parties, and ${guestRecords.length} guests.`);
