import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RsvpAttendance, RsvpChildAttendance, RsvpEvent, RsvpGuest, RsvpParty } from '../src/lib/airtable';
import {
  buildImportPlan,
  buildVenueCsv,
  parseCsv,
  parseImportCsv,
} from '../src/lib/rsvp-csv';

const events: RsvpEvent[] = [
  { airtableId: 'recLunch', eventId: 'welcome-lunch', name: 'Lunch', day: '', date: '', time: '', venue: '', allowsChildren: true, sortOrder: 10 },
  { airtableId: 'recReception', eventId: 'reception', name: 'Reception', day: '', date: '', time: '', venue: '', allowsChildren: false, sortOrder: 30 },
];

describe('parseCsv', () => {
  it('handles quoted fields with commas and escaped quotes', () => {
    const rows = parseCsv('a,b\n"x,y","she said ""hi"""\n');
    assert.deepEqual(rows, [
      ['a', 'b'],
      ['x,y', 'she said "hi"'],
    ]);
  });
});

describe('parseImportCsv', () => {
  const csv = [
    'party_id,party_display_name,first_name,last_name,aliases,invited_events,is_plus_one,email',
    'p1,The Dwyers,Chris,Dwyer,Chris;Christopher,welcome-lunch;reception,false,chris@example.com',
    'p1,The Dwyers,Kate,Dwyer,,reception,no,',
    'p2,,Avery,Brooks,Aves,reception,yes,avery@example.com',
  ].join('\n');

  it('parses rows, splits aliases/events, and coerces plus-one', () => {
    const { rows, errors } = parseImportCsv(csv);
    assert.equal(errors.length, 0);
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0].invitedEvents, ['welcome-lunch', 'reception']);
    assert.equal(rows[2].isPlusOne, true);
    assert.equal(rows[0].email, 'chris@example.com');
  });

  it('flags rows missing required fields and missing columns', () => {
    const bad = parseImportCsv('party_id,first_name\np1,Chris');
    assert.ok(bad.errors.some((e) => /Missing required column/.test(e.message)));
  });
});

describe('buildImportPlan', () => {
  it('groups by party, maps events, mints tokens for new parties, flags unknown events', () => {
    const { rows } = parseImportCsv(
      [
        'party_id,party_display_name,first_name,last_name,invited_events',
        'p1,The Dwyers,Chris,Dwyer,welcome-lunch;reception',
        'p1,The Dwyers,Kate,Dwyer,welcome-lunch;reception',
        'p2,,Avery,Brooks,reception;ghost-event',
      ].join('\n'),
    );

    const plan = buildImportPlan(rows, { parties: [], guests: [], events });

    assert.equal(plan.parties.length, 2);
    const dwyer = plan.parties.find((p) => p.partyKey === 'p1')!;
    assert.deepEqual(dwyer.invitedEventRecordIds, ['recLunch', 'recReception']);
    assert.equal(dwyer.mintEditToken, true);
    assert.deepEqual(plan.unknownEvents, ['ghost-event']);
    assert.deepEqual(plan.summary, { partiesCreated: 2, partiesUpdated: 0, guestsCreated: 3, guestsUpdated: 0 });
  });

  it('matches existing parties/guests for update instead of create', () => {
    const existingParties: RsvpParty[] = [
      { airtableId: 'recP1', partyId: 'p1', displayName: 'The Dwyers', invitedEventRecordIds: ['recReception'], email: 'old@x.com', editToken: 'tok', submitted: false, songRequests: '', note: '' },
    ];
    const existingGuests: RsvpGuest[] = [
      { airtableId: 'recChris', guestId: 'g', partyRecordId: 'recP1', firstName: 'Chris', lastName: 'Dwyer', aliases: '', dietaryTags: [], dietarySeverity: 'none', dietaryNote: '', isPlusOne: false },
    ];
    const { rows } = parseImportCsv(
      ['party_id,first_name,last_name,invited_events', 'p1,Chris,Dwyer,reception'].join('\n'),
    );

    const plan = buildImportPlan(rows, { parties: existingParties, guests: existingGuests, events });
    const p1 = plan.parties[0];
    assert.equal(p1.existingRecordId, 'recP1');
    assert.equal(p1.mintEditToken, false); // already has a token
    assert.equal(plan.guests[0].existingRecordId, 'recChris');
    assert.deepEqual(plan.summary, { partiesCreated: 0, partiesUpdated: 1, guestsCreated: 0, guestsUpdated: 1 });
  });
});

describe('buildVenueCsv', () => {
  const parties: RsvpParty[] = [
    { airtableId: 'recP1', partyId: 'p1', displayName: 'Dwyer', invitedEventRecordIds: ['recReception'], email: '', editToken: '', submitted: true, songRequests: '', note: '' },
  ];
  const guests: RsvpGuest[] = [
    { airtableId: 'recChris', guestId: 'c', partyRecordId: 'recP1', firstName: 'Chris', lastName: 'Dwyer', aliases: '', dietaryTags: ['GF'], dietarySeverity: 'allergy', dietaryNote: 'Severe', isPlusOne: false },
    { airtableId: 'recKate', guestId: 'k', partyRecordId: 'recP1', firstName: 'Kate', lastName: 'Dwyer', aliases: '', dietaryTags: [], dietarySeverity: 'none', dietaryNote: '', isPlusOne: false },
  ];
  const attendance: RsvpAttendance[] = [
    { airtableId: 'a1', partyRecordId: 'recP1', guestRecordId: 'recChris', eventRecordId: 'recReception', attending: true },
    { airtableId: 'a2', partyRecordId: 'recP1', guestRecordId: 'recKate', eventRecordId: 'recReception', attending: false },
  ];
  const childAttendance: RsvpChildAttendance[] = [];

  it('lists only attending guests with dietary detail', () => {
    const csv = buildVenueCsv('reception', { parties, guests, events, attendance, childAttendance });
    const lines = csv.split('\n');
    assert.equal(lines[0], 'Party,Guest,Dietary,Severity,Notes');
    assert.equal(lines.length, 2); // header + Chris only (Kate declined)
    assert.ok(lines[1].includes('Chris Dwyer'));
    assert.ok(lines[1].includes('GF'));
    assert.ok(!csv.includes('Kate'));
  });
});
