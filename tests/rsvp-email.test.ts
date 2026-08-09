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
  itinerary: 'https://mattandjill.wedding/itinerary?token=tok123',
  logo: 'https://mattandjill.wedding/_astro/jm-stamp.test.png',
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
    assert.equal(model.attendingReception, true);
    assert.deepEqual(model.songRequests, ['First Day of My Life']);
  });

  it('uses reception attendance for the attending email decision', () => {
    const welcomeOnlyPlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({
        ...w,
        attending: w.eventRecordId === 'recLunch',
      })),
      childWrites: [{ partyRecordId: 'recParty', eventRecordId: 'recLunch', count: 1 }],
    };
    const model = buildRecapModel({ party, guests, events, plan: welcomeOnlyPlan, links });

    assert.equal(model.declineAll, false);
    assert.equal(model.attendingReception, false);
  });

  it('recognizes the production reception (id wedding-reception, name "Wedding Celebration")', () => {
    // Regression: the live event has no "reception" in its display name, which
    // once made every confirmation email use the "we'll miss you" variant.
    const prodEvents: RsvpEvent[] = [
      { ...events[0] },
      { ...events[1], eventId: 'wedding-reception', name: 'Wedding Celebration' },
    ];
    const receptionOnlyPlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({
        ...w,
        attending: w.eventRecordId === 'recReception',
      })),
      childWrites: [],
    };
    const model = buildRecapModel({ party, guests, events: prodEvents, plan: receptionOnlyPlan, links });

    assert.equal(model.attendingReception, true);
    assert.match(renderConfirmationEmail(model).subject, /Your RSVP is in/);
  });

  it('flags a full decline', () => {
    const declinePlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({ ...w, attending: false })),
      childWrites: [],
    };
    const model = buildRecapModel({ party, guests, events, plan: declinePlan, links });
    assert.equal(model.declineAll, true);
    assert.equal(model.attendingReception, false);
  });
});

describe('renderConfirmationEmail', () => {
  it('renders subject + edit link + guest names', () => {
    const model = buildRecapModel({ party, guests, events, plan, links });
    const email = renderConfirmationEmail(model);

    assert.match(email.subject, /Your RSVP is in/);
    assert.ok(email.html.includes('tok123'));
    assert.ok(email.html.includes('jm-stamp.test.png'));
    assert.ok(email.html.includes("Thanks! Here&#39;s") || email.html.includes("Thanks! Here's"));
    assert.ok(email.html.includes('Chris Dwyer'));
    assert.ok(email.html.includes('Kate is gluten-free (severe)'));
    assert.ok(email.text.includes('Edit your RSVP: https://mattandjill.wedding/rsvp/edit?token=tok123'));
    assert.ok(email.text.includes('Your itinerary: https://mattandjill.wedding/itinerary?token=tok123'));
    assert.ok(email.text.includes('Email us at jillianmattco@gmail.com'));
    assert.ok(email.text.includes('Planning your trip?'));
  });

  it('uses the regretful subject when Reception is declined even if another event is accepted', () => {
    const welcomeOnlyPlan: SubmissionPlan = {
      ...plan,
      attendanceWrites: plan.attendanceWrites.map((w) => ({
        ...w,
        attending: w.eventRecordId === 'recLunch',
      })),
      childWrites: [{ partyRecordId: 'recParty', eventRecordId: 'recLunch', count: 1 }],
    };
    const model = buildRecapModel({ party, guests, events, plan: welcomeOnlyPlan, links });
    const email = renderConfirmationEmail(model);

    assert.match(email.subject, /miss you/i);
    assert.ok(email.html.includes("Thank you! Here&#39;s") || email.html.includes("Thank you! Here's"));
    assert.ok(email.html.includes('Thanks for letting us know &amp; we&#39;ll miss you') || email.html.includes("Thanks for letting us know &amp; we'll miss you"));
    assert.ok(!email.text.includes('Planning your trip?'));
  });
});
