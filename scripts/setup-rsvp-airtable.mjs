import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const API_ORIGIN = 'https://api.airtable.com/v0';
const META_ORIGIN = `${API_ORIGIN}/meta`;

loadDotEnvLocal();

const apiKey = requireEnv('AIRTABLE_API_KEY');
const baseId = normalizeBaseId(requireEnv('AIRTABLE_BASE_ID'));

const checkboxOptions = { color: 'greenBright', icon: 'check' };
const numberOptions = { precision: 0 };
const dateOptions = { dateFormat: { name: 'iso', format: 'YYYY-MM-DD' } };
const dateTimeOptions = {
  timeZone: 'America/Denver',
  dateFormat: { name: 'iso', format: 'YYYY-MM-DD' },
  timeFormat: { name: '24hour', format: 'HH:mm' },
};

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
    throw new Error(`${name} is required. Add it to .env.local or export it before running.`);
  }
  return value;
}

function normalizeBaseId(value) {
  const match = value.match(/app[A-Za-z0-9]{14}/);
  if (!match) {
    throw new Error('AIRTABLE_BASE_ID must include an Airtable base id starting with app.');
  }
  return match[0];
}

async function airtableRequest(url, init) {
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
    throw new Error(`${response.status} ${response.statusText}: ${message}`);
  }

  return body;
}

async function getSchema() {
  return airtableRequest(`${META_ORIGIN}/bases/${baseId}/tables`);
}

function tableByName(schema, tableName) {
  return schema.tables.find((table) => table.name.toLowerCase() === tableName.toLowerCase());
}

function fieldByName(table, fieldName) {
  return table.fields.find((field) => field.name.toLowerCase() === fieldName.toLowerCase());
}

async function createTable(schema, tableName, fields) {
  const existing = tableByName(schema, tableName);
  if (existing) {
    console.log(`Table exists: ${tableName}`);
    return existing;
  }

  console.log(`Creating table: ${tableName}`);
  return airtableRequest(`${META_ORIGIN}/bases/${baseId}/tables`, {
    method: 'POST',
    body: JSON.stringify({
      name: tableName,
      fields,
    }),
  });
}

async function createField(table, field) {
  if (fieldByName(table, field.name)) {
    console.log(`Field exists: ${table.name}.${field.name}`);
    return;
  }

  console.log(`Creating field: ${table.name}.${field.name}`);
  await airtableRequest(`${META_ORIGIN}/bases/${baseId}/tables/${table.id}/fields`, {
    method: 'POST',
    body: JSON.stringify(field),
  });
}

function textField(name) {
  return { name, type: 'singleLineText' };
}

function longTextField(name) {
  return { name, type: 'multilineText' };
}

function emailField(name) {
  return { name, type: 'email' };
}

function checkboxField(name) {
  return { name, type: 'checkbox', options: checkboxOptions };
}

function numberField(name) {
  return { name, type: 'number', options: numberOptions };
}

function dateField(name) {
  return { name, type: 'date', options: dateOptions };
}

function dateTimeField(name) {
  return { name, type: 'dateTime', options: dateTimeOptions };
}

function singleSelectField(name, choices) {
  return {
    name,
    type: 'singleSelect',
    options: { choices: choices.map((choice) => ({ name: choice })) },
  };
}

function multiSelectField(name, choices) {
  return {
    name,
    type: 'multipleSelects',
    options: { choices: choices.map((choice) => ({ name: choice })) },
  };
}

function linkField(name, linkedTableId) {
  return {
    name,
    type: 'multipleRecordLinks',
    options: { linkedTableId },
  };
}

async function refreshSchema() {
  schema = await getSchema();
  return schema;
}

let schema = await getSchema();

await createTable(schema, 'Event', [textField('id')]);
await createTable(schema, 'Party', [textField('id')]);
await createTable(schema, 'Guest', [textField('id')]);
await createTable(schema, 'Attendance', [textField('id')]);
await createTable(schema, 'ChildAttendance', [textField('id')]);

await refreshSchema();

const eventTable = tableByName(schema, 'Event');
const partyTable = tableByName(schema, 'Party');
const guestTable = tableByName(schema, 'Guest');
const attendanceTable = tableByName(schema, 'Attendance');
const childAttendanceTable = tableByName(schema, 'ChildAttendance');

const tableFields = [
  [
    eventTable,
    [
      textField('name'),
      textField('day'),
      dateField('date'),
      textField('time'),
      textField('venue'),
      checkboxField('allowsChildren'),
      numberField('sortOrder'),
    ],
  ],
  [
    partyTable,
    [
      textField('displayName'),
      linkField('invitedEventIds', eventTable.id),
      emailField('email'),
      textField('editToken'),
      checkboxField('submitted'),
      dateTimeField('submittedAt'),
      longTextField('songRequests'),
      longTextField('note'),
    ],
  ],
  [
    guestTable,
    [
      linkField('party', partyTable.id),
      textField('firstName'),
      textField('lastName'),
      longTextField('aliases'),
      multiSelectField('dietaryTags', ['veg', 'vegan', 'GF', 'DF', 'nut allergy', 'other']),
      singleSelectField('dietarySeverity', ['allergy', 'preference', 'none']),
      longTextField('dietaryNote'),
      checkboxField('isPlusOne'),
    ],
  ],
  [
    attendanceTable,
    [
      linkField('party', partyTable.id),
      linkField('guest', guestTable.id),
      linkField('event', eventTable.id),
      checkboxField('attending'),
    ],
  ],
  [
    childAttendanceTable,
    [
      linkField('party', partyTable.id),
      linkField('event', eventTable.id),
      numberField('count'),
    ],
  ],
];

for (const [table, fields] of tableFields) {
  for (const field of fields) {
    await createField(table, field);
  }
}

console.log('RSVP Airtable schema is ready.');
