import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RsvpEvent, RsvpGuest, RsvpParty } from '../src/lib/airtable';
import type { SubmissionPlan } from '../src/lib/rsvp-submit';
import { buildRecapModel, renderConfirmationEmail, type RecapLinks } from '../src/lib/rsvp-email';

const events: RsvpEvent[] = [
  { airtableId: 'recLunch', eventId: 'lunch', name: 'Welcome Lunch', day: 'Thu', date: '2026-09-24', time: '12pm', venue: 'TBD', allowsChildren: true, sortOrder: 10 },
  { airtableId: 'recReception', eventId: 'reception', name: 'Reception', day: 'Fri', date: '2026-09-25', time: '5pm', venue: 'Farmette', allowsChildren: false, sortOrder: 30 },
];

const party: RsvpParty = {
  airtableId: 'recParty',
  partyId: 'party-dwyer',
  displayName: 'Dwyer Family',
  invitedEventRecordIds: ['recLunch', 'recReception'],
  submitted: true,
};

const guests: RsvpGuest[] = [
  { airtableId: 'recChris', guestId: 'chris', partyRecordId: 'recParty', firstName: 'Chris', lastName: 'Dwyer', aliases: '', isPlusOne: false },
  { airtableId: 'recKate', guestId: 'kate', partyRecordId: 'recParty', firstName: 'Kate', lastName: 'Dwyer', aliases: '', isPlusOne: false },
];

const links: RecapLinks = {
  edit: 'https://mattandjill.wedding/rsvp/edit?token=tok123',
  stay: 'https://mattandjill.wedding/stay',
  boulder: 'https://mattandjill.wedding/boulder',
  hotel: 'https://book.example.com',
};

const plan: SubmissionPlan = {
  partyRecordId: 'recParty',
  attendanceWrites: [
    { partyRecordId: 'recParty', guestRecordId: 'recChris', eventRecordId: 'recLunch', attending: true },
    { partyRecordId: 'recParty', guestRecordId: 'recKate', eventRecordId: 'recLunch', attending: false },
    { partyRecordId: 'recParty', guestRecordId: 'recChris', eventRecordId: 'recReception', attending: true },
    { partyRecordId: 'recParty', guestRecordId: 'recKate', eventRecordId: 'recReception', attending: true },
  ],
  childWrites: [{ partyRecordId: 'recParty', eventRecordId: 'recLunch', count: 2 }],
  partyEmail: 'chris@example.com',
  dietaryNotes: 'Kate is gluten-free (severe)',
  songRequests: 'First Day of My Life',
  note: 'Cannot wait',
};

describe('buildRecapModel', () => {
  it('summarizes attendance, kids, and dietary per the write plan', () => {
    const model = buildRecapModel({ party, guests, events, plan, links });

    const lunch = model.events.find((e) => e.name === 'Welcome Lunch')!;
    assert.deepEqual(lunch.attending, ['Chris Dwyer']);
    assert.equal(lunch.childCount, 2);

    const reception = model.events.find((e) => e.name === 'Reception')!;
    assert.deepEqual(reception.attending, ['Chris Dwyer', 'Kate Dwyer']);
    assert.equal(reception.childCount, 0);

    const kate = model.guests.find((g) => g.name === 'Kate Dwyer')!;
    assert.deepEqual(kate.attendingEvents, ['Reception']);
    assert.equal(model.dietaryNotes, 'Kate is gluten-free (severe)');

    assert.equal(model.declineAll, false);
    assert.deepEqual(model.songRequests, ['First Day of My Life']);
  });

  it('flags a full decline', () => {
    const declinePlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({ ...w, attending: false })),
      childWrites: [],
    };
    const model = buildRecapModel({ party, guests, events, plan: declinePlan, links });
    assert.equal(model.declineAll, true);
  });
});

describe('renderConfirmationEmail', () => {
  it('renders subject + edit link + guest names', () => {
    const model = buildRecapModel({ party, guests, events, plan, links });
    const email = renderConfirmationEmail(model);

    assert.match(email.subject, /Your RSVP is in/);
    assert.ok(email.html.includes('tok123'));
    assert.ok(email.html.includes('Chris Dwyer'));
    assert.ok(email.html.includes('Kate is gluten-free (severe)'));
    assert.ok(email.text.includes('Edit your RSVP: https://mattandjill.wedding/rsvp/edit?token=tok123'));
  });

  it('uses the regretful subject on a full decline', () => {
    const declinePlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({ ...w, attending: false })),
      childWrites: [],
    };
    const model = buildRecapModel({ party, guests, events, plan: declinePlan, links });
    assert.match(renderConfirmationEmail(model).subject, /miss you/i);
  });
});
