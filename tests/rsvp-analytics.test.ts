import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  RsvpAttendance,
  RsvpChildAttendance,
  RsvpEvent,
  RsvpGuest,
  RsvpParty,
} from '../src/lib/airtable';
import { buildAnalytics } from '../src/lib/rsvp-analytics';

const events: RsvpEvent[] = [
  { airtableId: 'recLunch', eventId: 'lunch', name: 'Lunch', day: 'Thu', date: '', time: '', venue: '', allowsChildren: true, sortOrder: 10 },
  { airtableId: 'recReception', eventId: 'reception', name: 'Reception', day: 'Fri', date: '', time: '', venue: '', allowsChildren: false, sortOrder: 30 },
];

const parties: RsvpParty[] = [
  { airtableId: 'recP1', partyId: 'p1', displayName: 'Dwyer', invitedEventRecordIds: ['recLunch', 'recReception'], email: '', editToken: 't1', submitted: true, songRequests: 'Song A\nSong B', note: '' },
  { airtableId: 'recP2', partyId: 'p2', displayName: 'Ramirez', invitedEventRecordIds: ['recReception'], email: '', editToken: 't2', submitted: false, songRequests: '', note: '' },
];

const guests: RsvpGuest[] = [
  { airtableId: 'recChris', guestId: 'chris', partyRecordId: 'recP1', firstName: 'Chris', lastName: 'Dwyer', aliases: '', dietaryTags: ['GF'], dietarySeverity: 'allergy', dietaryNote: 'Severe', isPlusOne: false },
  { airtableId: 'recKate', guestId: 'kate', partyRecordId: 'recP1', firstName: 'Kate', lastName: 'Dwyer', aliases: '', dietaryTags: [], dietarySeverity: 'none', dietaryNote: '', isPlusOne: false },
  { airtableId: 'recElena', guestId: 'elena', partyRecordId: 'recP2', firstName: 'Elena', lastName: 'Ramirez', aliases: '', dietaryTags: ['vegan'], dietarySeverity: 'preference', dietaryNote: '', isPlusOne: false },
];

const attendance: RsvpAttendance[] = [
  { airtableId: 'a1', partyRecordId: 'recP1', guestRecordId: 'recChris', eventRecordId: 'recLunch', attending: true },
  { airtableId: 'a2', partyRecordId: 'recP1', guestRecordId: 'recKate', eventRecordId: 'recLunch', attending: false },
  { airtableId: 'a3', partyRecordId: 'recP1', guestRecordId: 'recChris', eventRecordId: 'recReception', attending: true },
  { airtableId: 'a4', partyRecordId: 'recP1', guestRecordId: 'recKate', eventRecordId: 'recReception', attending: true },
];

const childAttendance: RsvpChildAttendance[] = [
  { airtableId: 'c1', partyRecordId: 'recP1', eventRecordId: 'recLunch', count: 2 },
];

describe('buildAnalytics', () => {
  const result = buildAnalytics({ parties, guests, events, attendance, childAttendance });

  it('computes overall response rate', () => {
    assert.deepEqual(result.overall, {
      invitedParties: 2,
      submittedParties: 1,
      outstandingParties: 1,
      responseRatePct: 50,
    });
  });

  it('computes per-event adults, kids, headcount, and declines', () => {
    const lunch = result.perEvent.find((e) => e.eventId === 'lunch')!;
    assert.equal(lunch.adults, 1);
    assert.equal(lunch.kids, 2);
    assert.equal(lunch.headcount, 3);
    assert.equal(lunch.declines, 1);

    const reception = result.perEvent.find((e) => e.eventId === 'reception')!;
    assert.equal(reception.adults, 2);
    assert.equal(reception.kids, 0);
    assert.equal(reception.headcount, 2);
    assert.equal(reception.invitedParties, 2);
  });

  it('lists dietary only for submitted parties', () => {
    assert.equal(result.dietary.length, 1);
    assert.deepEqual(result.dietary[0], {
      guest: 'Chris Dwyer',
      party: 'Dwyer',
      tags: ['GF'],
      severity: 'allergy',
      note: 'Severe',
    });
  });

  it('collects the running song list and outstanding parties', () => {
    assert.deepEqual(result.songs, ['Song A', 'Song B']);
    assert.deepEqual(result.outstanding, [{ partyId: 'p2', displayName: 'Ramirez', guestCount: 1 }]);
  });
});
