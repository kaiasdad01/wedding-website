import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RsvpEvent, RsvpGuest, RsvpParty } from '../src/lib/airtable';
import {
  mapDietaryTags,
  validateSubmission,
  type SubmissionRequest,
} from '../src/lib/rsvp-submit';

const events: RsvpEvent[] = [
  { airtableId: 'recLunch', eventId: 'welcome-lunch', name: 'Welcome Lunch', day: 'Thu', date: '2026-09-24', time: '12pm', venue: 'TBD', allowsChildren: true, sortOrder: 10 },
  { airtableId: 'recReception', eventId: 'reception', name: 'Reception', day: 'Fri', date: '2026-09-25', time: '5pm', venue: 'Farmette', allowsChildren: false, sortOrder: 30 },
  { airtableId: 'recOther', eventId: 'other-party', name: 'Other', day: 'Sat', date: '2026-09-26', time: '1pm', venue: 'X', allowsChildren: true, sortOrder: 40 },
];

const party: RsvpParty = {
  airtableId: 'recParty',
  partyId: 'party-dwyer',
  displayName: 'Dwyer Family',
  invitedEventRecordIds: ['recLunch', 'recReception'],
  submitted: false,
};

function guest(over: Partial<RsvpGuest>): RsvpGuest {
  return {
    airtableId: 'recG',
    guestId: 'g',
    partyRecordId: 'recParty',
    firstName: 'A',
    lastName: 'B',
    aliases: '',
    dietaryTags: [],
    dietarySeverity: 'none',
    dietaryNote: '',
    isPlusOne: false,
    ...over,
  };
}

const guests: RsvpGuest[] = [
  guest({ airtableId: 'recChris', guestId: 'guest-chris', firstName: 'Chris', lastName: 'Dwyer' }),
  guest({ airtableId: 'recKate', guestId: 'guest-kate', firstName: 'Kate', lastName: 'Dwyer' }),
  guest({ airtableId: 'recOutsider', guestId: 'guest-out', partyRecordId: 'recOtherParty', firstName: 'Z', lastName: 'Z' }),
];

const data = { parties: [party], guests, events };

function baseRequest(over: Partial<SubmissionRequest> = {}): SubmissionRequest {
  return {
    partyId: 'party-dwyer',
    email: 'chris@example.com',
    attendances: [
      { guestId: 'guest-chris', eventId: 'welcome-lunch', attending: true },
      { guestId: 'guest-kate', eventId: 'welcome-lunch', attending: false },
      { guestId: 'guest-chris', eventId: 'reception', attending: true },
      { guestId: 'guest-kate', eventId: 'reception', attending: true },
    ],
    children: [{ eventId: 'welcome-lunch', count: 2 }],
    dietaryByGuest: {
      'guest-kate': { tags: ['gluten-free', 'nut-allergy'], severity: 'allergy', note: 'Severe' },
    },
    songRequests: ['First Day of My Life', ''],
    note: '  Cannot wait  ',
    ...over,
  };
}

describe('mapDietaryTags', () => {
  it('maps wizard tag ids to Airtable choices and drops unknowns', () => {
    assert.deepEqual(mapDietaryTags(['vegetarian', 'gluten-free', 'bogus']), ['veg', 'GF']);
  });
});

describe('validateSubmission', () => {
  it('resolves slug ids to record ids and builds a clean write plan', () => {
    const result = validateSubmission(baseRequest(), data);
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.equal(result.plan.partyRecordId, 'recParty');
    assert.equal(result.plan.attendanceWrites.length, 4);
    assert.deepEqual(
      result.plan.attendanceWrites.find((w) => w.guestRecordId === 'recChris' && w.eventRecordId === 'recLunch'),
      { partyRecordId: 'recParty', guestRecordId: 'recChris', eventRecordId: 'recLunch', attending: true },
    );

    assert.deepEqual(result.plan.childWrites, [
      { partyRecordId: 'recParty', eventRecordId: 'recLunch', count: 2 },
    ]);

    const kate = result.plan.guestUpdates.find((u) => u.guestRecordId === 'recKate')!;
    assert.deepEqual(kate.dietaryTags, ['GF', 'nut allergy']);
    assert.equal(kate.dietarySeverity, 'allergy');
    assert.equal(kate.dietaryNote, 'Severe');

    assert.equal(result.plan.songRequests, 'First Day of My Life');
    assert.equal(result.plan.note, 'Cannot wait');
    assert.equal(result.plan.partyEmail, 'chris@example.com');
  });

  it('rejects an invalid email', () => {
    const result = validateSubmission(baseRequest({ email: 'nope' }), data);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'invalid_email');
  });

  it('rejects an unknown party', () => {
    const result = validateSubmission(baseRequest({ partyId: 'ghost' }), data);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'unknown_party');
  });

  it('rejects a guest who does not belong to the party', () => {
    const result = validateSubmission(
      baseRequest({ attendances: [{ guestId: 'guest-out', eventId: 'welcome-lunch', attending: true }] }),
      data,
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'guest_not_in_party');
  });

  it('rejects an event the party was not invited to', () => {
    const result = validateSubmission(
      baseRequest({ attendances: [{ guestId: 'guest-chris', eventId: 'other-party', attending: true }] }),
      data,
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'event_not_invited');
  });

  it('rejects children recorded for an adults-only event', () => {
    const result = validateSubmission(
      baseRequest({ children: [{ eventId: 'reception', count: 1 }] }),
      data,
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, 'children_not_allowed');
  });

  it('drops zero-count children and dedupes repeated guest/event pairs', () => {
    const result = validateSubmission(
      baseRequest({
        children: [{ eventId: 'welcome-lunch', count: 0 }],
        attendances: [
          { guestId: 'guest-chris', eventId: 'welcome-lunch', attending: false },
          { guestId: 'guest-chris', eventId: 'welcome-lunch', attending: true },
        ],
      }),
      data,
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.plan.childWrites.length, 0);
    assert.equal(result.plan.attendanceWrites.length, 1);
    assert.equal(result.plan.attendanceWrites[0].attending, true); // last write wins
  });
});
