import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildReview,
  canAdvance,
  createInitialState,
  isDeclineAll,
  isEventStepComplete,
  isValidEmail,
  reconcileState,
  setAttendance,
  setChildCount,
  unansweredPairs,
  type WizardParty,
} from '../src/lib/rsvp-wizard';

const party: WizardParty = {
  id: 'party-dwyer',
  displayName: 'The Dwyer Family',
  guests: [
    { id: 'guest-chris', firstName: 'Christopher', lastName: 'Dwyer', fullName: 'Christopher Dwyer', isPlusOne: false },
    { id: 'guest-kate', firstName: 'Caitlin', lastName: 'Dwyer', fullName: 'Caitlin Dwyer', isPlusOne: false },
  ],
  invitedEvents: [
    { id: 'welcome-lunch', name: 'Welcome Lunch', day: 'Thursday', date: '2026-09-24', time: '12:00pm', venue: 'TBD', allowsChildren: true, sortOrder: 10 },
    { id: 'wedding-reception', name: 'Wedding Reception', day: 'Friday', date: '2026-09-25', time: '5:00pm', venue: 'Lyons Farmette', allowsChildren: false, sortOrder: 30 },
  ],
};

describe('createInitialState', () => {
  it('starts every guest/event attendance unselected and seeds child counts only for kid-friendly events', () => {
    const state = createInitialState(party);

    assert.equal(state.step, 2);
    assert.deepEqual(state.attendance['welcome-lunch'], {});
    assert.deepEqual(state.attendance['wedding-reception'], {});
    assert.equal(state.childCounts['welcome-lunch'], 0);
    assert.equal('wedding-reception' in state.childCounts, false);
    assert.deepEqual(state.dietary['guest-chris'], { tags: [], severity: 'none', note: '' });
  });
});

describe('event step completion', () => {
  it('is incomplete until every guest answers every event', () => {
    const state = createInitialState(party);
    assert.equal(isEventStepComplete(state, party), false);
    assert.equal(unansweredPairs(state, party).length, 4);

    setAttendance(state, 'welcome-lunch', 'guest-chris', true);
    setAttendance(state, 'welcome-lunch', 'guest-kate', false);
    setAttendance(state, 'wedding-reception', 'guest-chris', true);
    assert.equal(isEventStepComplete(state, party), false);

    setAttendance(state, 'wedding-reception', 'guest-kate', true);
    assert.equal(isEventStepComplete(state, party), true);
    assert.equal(canAdvance(state, party, 3), true);
  });
});

describe('decline-all', () => {
  it('detects a fully declined party only when all answers are an explicit no', () => {
    const state = createInitialState(party);
    setAttendance(state, 'welcome-lunch', 'guest-chris', false);
    setAttendance(state, 'welcome-lunch', 'guest-kate', false);
    setAttendance(state, 'wedding-reception', 'guest-chris', false);
    assert.equal(isDeclineAll(state, party), false); // not all answered yet

    setAttendance(state, 'wedding-reception', 'guest-kate', false);
    assert.equal(isDeclineAll(state, party), true);

    setChildCount(state, 'welcome-lunch', 1);
    assert.equal(isDeclineAll(state, party), false); // a kid is still coming
  });
});

describe('buildReview', () => {
  it('groups split attendance by event and by guest, with kid counts', () => {
    const state = createInitialState(party);
    setAttendance(state, 'welcome-lunch', 'guest-chris', true);
    setAttendance(state, 'welcome-lunch', 'guest-kate', false);
    setAttendance(state, 'wedding-reception', 'guest-chris', true);
    setAttendance(state, 'wedding-reception', 'guest-kate', true);
    setChildCount(state, 'welcome-lunch', 2);
    state.dietary['guest-kate'] = { tags: ['gluten-free'], severity: 'allergy', note: 'Severe' };
    state.songRequests = ['First Day of My Life', ''];
    state.note = '  See you there  ';
    state.email = 'chris@example.com';

    const review = buildReview(state, party);

    const lunch = review.byEvent.find((entry) => entry.event.id === 'welcome-lunch')!;
    assert.deepEqual(lunch.attending.map((g) => g.id), ['guest-chris']);
    assert.deepEqual(lunch.declined.map((g) => g.id), ['guest-kate']);
    assert.equal(lunch.childCount, 2);

    const reception = review.byEvent.find((entry) => entry.event.id === 'wedding-reception')!;
    assert.deepEqual(reception.attending.map((g) => g.id), ['guest-chris', 'guest-kate']);
    assert.equal(reception.childCount, 0); // reception never carries kids

    const kate = review.byGuest.find((entry) => entry.guest.id === 'guest-kate')!;
    assert.deepEqual(
      kate.events.map((e) => ({ id: e.event.id, attending: e.attending })),
      [
        { id: 'welcome-lunch', attending: false },
        { id: 'wedding-reception', attending: true },
      ],
    );
    assert.equal(kate.dietary.severity, 'allergy');

    assert.deepEqual(review.songRequests, ['First Day of My Life']); // blanks dropped
    assert.equal(review.note, 'See you there'); // trimmed
    assert.equal(review.declineAll, false);
  });
});

describe('reconcileState', () => {
  it('drops answers for guests/events no longer in the party and clamps the step', () => {
    const stale = createInitialState(party);
    setAttendance(stale, 'welcome-lunch', 'guest-chris', true);
    setAttendance(stale, 'welcome-lunch', 'guest-ghost', true);
    stale.childCounts['welcome-lunch'] = 3;
    stale.step = 99;

    const reconciled = reconcileState(stale, party);
    assert.equal(reconciled.attendance['welcome-lunch']['guest-chris'], true);
    assert.equal('guest-ghost' in reconciled.attendance['welcome-lunch'], false);
    assert.equal(reconciled.childCounts['welcome-lunch'], 3);
    assert.equal(reconciled.step, 5);
  });
});

describe('isValidEmail', () => {
  it('accepts a plausible address and rejects junk', () => {
    assert.equal(isValidEmail('chris@example.com'), true);
    assert.equal(isValidEmail('chris@example'), false);
    assert.equal(isValidEmail('no-at-sign.com'), false);
    assert.equal(isValidEmail('  spaced @x.com'), false);
  });
});
