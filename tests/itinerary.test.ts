import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  attendanceLabel,
  eventMatches,
  hasAttendanceAnswers,
  personalizedEvents,
  type ItineraryParty,
} from '../src/lib/itinerary';

const party: ItineraryParty = {
  id: 'dwyer',
  displayName: 'The Dwyer Family',
  submitted: true,
  guests: [
    { id: 'chris', fullName: 'Chris Dwyer' },
    { id: 'kate', fullName: 'Kate Dwyer' },
  ],
  invitedEvents: [
    {
      id: 'welcome-drinks',
      name: 'Welcome Event',
      day: 'Thursday',
      date: '2026-09-24',
      time: '6pm',
      venue: 'Limelight Hotel',
    },
    {
      id: 'wedding-reception',
      name: 'Wedding Celebration',
      day: 'Friday',
      date: '2026-09-25',
      time: '5pm',
      venue: 'Lyons Farmette',
    },
  ],
};

describe('personalizedEvents', () => {
  it('keeps only attending events and lists the attending guests', () => {
    const events = personalizedEvents(party, {
      attendance: {
        'welcome-drinks': { chris: true, kate: false },
        'wedding-reception': { chris: true, kate: true },
      },
    });

    assert.deepEqual(events, [
      { eventId: 'welcome-drinks', guestNames: ['Chris Dwyer'], childCount: 0 },
      {
        eventId: 'wedding-reception',
        guestNames: ['Chris Dwyer', 'Kate Dwyer'],
        childCount: 0,
      },
    ]);
    assert.equal(eventMatches(['wedding-reception'], events)?.guestNames.length, 2);
  });

  it('includes an event when only children are attending', () => {
    const events = personalizedEvents(party, {
      attendance: { 'welcome-drinks': { chris: false, kate: false } },
      childCounts: { 'welcome-drinks': 2 },
    });

    assert.deepEqual(events, [
      { eventId: 'welcome-drinks', guestNames: [], childCount: 2 },
    ]);
    assert.equal(attendanceLabel(events[0]), '2 children');
  });

  it('recognizes answered full declines separately from an empty RSVP', () => {
    const declined = {
      attendance: {
        'welcome-drinks': { chris: false, kate: false },
        'wedding-reception': { chris: false, kate: false },
      },
    };

    assert.equal(hasAttendanceAnswers(declined), true);
    assert.deepEqual(personalizedEvents(party, declined), []);
    assert.equal(hasAttendanceAnswers({ attendance: {} }), false);
  });
});
