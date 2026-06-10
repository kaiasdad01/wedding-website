# RSVP Airtable Setup

Create one Airtable base with these tables and fields before running the seed
script. Field names are case-sensitive because the server code reads them through
the Airtable REST API.

## Tables

### Event

| Field | Type |
| --- | --- |
| `id` | Single line text |
| `name` | Single line text |
| `day` | Single line text |
| `date` | Date |
| `time` | Single line text |
| `venue` | Single line text |
| `allowsChildren` | Checkbox |
| `sortOrder` | Number |

### Party

| Field | Type |
| --- | --- |
| `id` | Single line text |
| `displayName` | Single line text |
| `invitedEventIds` | Link to `Event`, allow multiple records |
| `email` | Email |
| `editToken` | Single line text |
| `submitted` | Checkbox |
| `submittedAt` | Date with time |
| `dietaryNotes` | Long text |
| `songRequests` | Long text |
| `note` | Long text |

### Guest

| Field | Type |
| --- | --- |
| `id` | Single line text — display label (full name); the app keys guests by Airtable record id |
| `party` | Link to `Party`, one record |
| `firstName` | Single line text |
| `lastName` | Single line text |
| `aliases` | Long text |
| `isPlusOne` | Checkbox |

### Attendance

| Field | Type |
| --- | --- |
| `id` | Single line text — display label written at submit time, e.g. "Kaia Dwyfilippo — Welcome Event (Yes)" |
| `party` | Link to `Party`, one record |
| `guest` | Link to `Guest`, one record |
| `event` | Link to `Event`, one record |
| `attending` | Checkbox |

### ChildAttendance

| Field | Type |
| --- | --- |
| `id` | Single line text — display label written at submit time |
| `party` | Link to `Party`, one record |
| `event` | Link to `Event`, one record |
| `count` | Number |

## Seed Data

Create a local setup personal access token with schema read/write and data
read/write access to this base. Then create the tables and fields:

```bash
AIRTABLE_API_KEY=pat... AIRTABLE_BASE_ID=app... npm run setup:rsvp
```

After the schema is ready, seed the fake Slice 1 records:

```bash
AIRTABLE_API_KEY=pat... AIRTABLE_BASE_ID=app... npm run seed:rsvp
```

The script inserts the four wedding events and four fake test parties, including
aliases, a kids-family scenario, and a restricted Welcome Lunch invite.
It expects an empty RSVP base and will stop if the `Event`, `Party`, or `Guest`
tables already contain records.

## Runtime Environment

Set these environment variables in Vercel with a separate runtime personal
access token. Give the runtime token only the scopes needed by deployed
endpoints; for Slice 1, read access to the `Event` table is enough.

```bash
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...
```

After seeding, `/api/rsvp/ping` should return `ok: true` and
`hasEventRecords: true` without exposing event details.
