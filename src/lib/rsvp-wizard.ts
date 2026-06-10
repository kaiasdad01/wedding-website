// Client-side wizard state + derivations for the RSVP flow (Slice 3).
// Pure logic lives here so it can be unit-tested; the /rsvp page owns rendering,
// persistence, and DOM wiring. State shape mirrors the sanitized lookup payload
// (see rsvp-lookup.ts) so the page can hand a found party straight in.

export interface WizardGuest {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  isPlusOne: boolean;
}

export interface WizardEvent {
  id: string;
  name: string;
  day: string;
  date: string;
  time: string;
  venue: string;
  allowsChildren: boolean;
  sortOrder: number;
}

export interface WizardParty {
  id: string;
  displayName: string;
  guests: WizardGuest[];
  invitedEvents: WizardEvent[];
}

export type DietarySeverity = 'allergy' | 'preference' | 'none';

export interface GuestDietary {
  tags: string[];
  severity: DietarySeverity;
  note: string;
}

export interface WizardState {
  partyId: string;
  step: number;
  /** eventId -> guestId -> attending. A missing guestId means "not yet answered". */
  attendance: Record<string, Record<string, boolean>>;
  /** eventId -> child headcount (only present for kid-friendly events). */
  childCounts: Record<string, number>;
  /** guestId -> dietary detail. */
  dietary: Record<string, GuestDietary>;
  songRequests: string[];
  note: string;
  email: string;
}

// Wizard covers spec steps 2-5 (lookup is step 1, handled by the page shell).
export const FIRST_STEP = 2;
export const LAST_STEP = 5;
export const TOTAL_STEPS = LAST_STEP - FIRST_STEP + 1;
export const MAX_SONG_REQUESTS = 2;

export const STEP_TITLES: Record<number, string> = {
  2: 'Your party',
  3: 'Which moments?',
  4: 'A few details',
  5: 'Review & send',
};

/** 1-based position within the wizard, e.g. step 2 -> "1 of 4". */
export function stepPosition(step: number): number {
  return step - FIRST_STEP + 1;
}

export const DIETARY_TAGS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'dairy-free', label: 'Dairy-free' },
  { id: 'nut-allergy', label: 'Nut allergy' },
  { id: 'other', label: 'Other' },
] as const;

export function createInitialState(party: WizardParty): WizardState {
  const attendance: Record<string, Record<string, boolean>> = {};
  const childCounts: Record<string, number> = {};

  for (const event of party.invitedEvents) {
    attendance[event.id] = {};
    if (event.allowsChildren) {
      childCounts[event.id] = 0;
    }
  }

  const dietary: Record<string, GuestDietary> = {};
  for (const guest of party.guests) {
    dietary[guest.id] = { tags: [], severity: 'none', note: '' };
  }

  return {
    partyId: party.id,
    step: FIRST_STEP,
    attendance,
    childCounts,
    dietary,
    songRequests: [],
    note: '',
    email: '',
  };
}

/**
 * Reconcile a (possibly stale) persisted state against the party it belongs to:
 * drop answers for events/guests no longer present, and backfill missing keys.
 * Keeps cross-refresh resume robust if the guest list changes underneath us.
 */
export function reconcileState(state: WizardState, party: WizardParty): WizardState {
  const base = createInitialState(party);
  const guestIds = new Set(party.guests.map((guest) => guest.id));

  for (const event of party.invitedEvents) {
    const saved = state.attendance[event.id] ?? {};
    for (const [guestId, attending] of Object.entries(saved)) {
      if (guestIds.has(guestId)) {
        base.attendance[event.id][guestId] = attending;
      }
    }
    if (event.allowsChildren && typeof state.childCounts[event.id] === 'number') {
      base.childCounts[event.id] = Math.max(0, Math.floor(state.childCounts[event.id]));
    }
  }

  for (const guest of party.guests) {
    const saved = state.dietary[guest.id];
    if (saved) {
      base.dietary[guest.id] = {
        tags: saved.tags.filter((tag) => DIETARY_TAGS.some((known) => known.id === tag)),
        severity: saved.severity ?? 'none',
        note: saved.note ?? '',
      };
    }
  }

  base.songRequests = (state.songRequests ?? []).slice(0, MAX_SONG_REQUESTS);
  base.note = state.note ?? '';
  base.email = state.email ?? '';
  base.step = clampStep(state.step);
  return base;
}

export function clampStep(step: number): number {
  if (!Number.isFinite(step)) return FIRST_STEP;
  return Math.min(LAST_STEP, Math.max(FIRST_STEP, Math.floor(step)));
}

export function setAttendance(
  state: WizardState,
  eventId: string,
  guestId: string,
  attending: boolean,
): void {
  if (!state.attendance[eventId]) state.attendance[eventId] = {};
  state.attendance[eventId][guestId] = attending;
}

export function getAttendance(
  state: WizardState,
  eventId: string,
  guestId: string,
): boolean | undefined {
  return state.attendance[eventId]?.[guestId];
}

export function setChildCount(state: WizardState, eventId: string, count: number): void {
  state.childCounts[eventId] = Math.max(0, Math.floor(count));
}

/** True once every invited guest has an explicit yes/no for every invited event. */
export function isEventStepComplete(state: WizardState, party: WizardParty): boolean {
  return unansweredPairs(state, party).length === 0;
}

/** [eventId, guestId] pairs still missing an answer, in display order. */
export function unansweredPairs(state: WizardState, party: WizardParty): Array<[string, string]> {
  const pending: Array<[string, string]> = [];
  for (const event of party.invitedEvents) {
    for (const guest of party.guests) {
      if (typeof getAttendance(state, event.id, guest.id) !== 'boolean') {
        pending.push([event.id, guest.id]);
      }
    }
  }
  return pending;
}

/** True when every guest declined every event (a complete, explicit regretful no). */
export function isDeclineAll(state: WizardState, party: WizardParty): boolean {
  if (!isEventStepComplete(state, party)) return false;
  for (const event of party.invitedEvents) {
    for (const guest of party.guests) {
      if (getAttendance(state, event.id, guest.id) === true) return false;
    }
    if ((state.childCounts[event.id] ?? 0) > 0) return false;
  }
  return true;
}

export function attendingGuests(
  state: WizardState,
  party: WizardParty,
  eventId: string,
): WizardGuest[] {
  return party.guests.filter((guest) => getAttendance(state, eventId, guest.id) === true);
}

export function decliningGuests(
  state: WizardState,
  party: WizardParty,
  eventId: string,
): WizardGuest[] {
  return party.guests.filter((guest) => getAttendance(state, eventId, guest.id) === false);
}

export interface EventReview {
  event: WizardEvent;
  attending: WizardGuest[];
  declined: WizardGuest[];
  childCount: number;
}

export interface GuestReview {
  guest: WizardGuest;
  events: Array<{ event: WizardEvent; attending: boolean }>;
  dietary: GuestDietary;
}

export interface WizardReview {
  byEvent: EventReview[];
  byGuest: GuestReview[];
  songRequests: string[];
  note: string;
  email: string;
  declineAll: boolean;
}

/** Build the Step 5 summary: grouped by event (headcount sanity) and by guest. */
export function buildReview(state: WizardState, party: WizardParty): WizardReview {
  const events = [...party.invitedEvents].sort((a, b) => a.sortOrder - b.sortOrder);

  const byEvent: EventReview[] = events.map((event) => ({
    event,
    attending: attendingGuests(state, party, event.id),
    declined: decliningGuests(state, party, event.id),
    childCount: event.allowsChildren ? state.childCounts[event.id] ?? 0 : 0,
  }));

  const byGuest: GuestReview[] = party.guests.map((guest) => ({
    guest,
    events: events.map((event) => ({
      event,
      attending: getAttendance(state, event.id, guest.id) === true,
    })),
    dietary: state.dietary[guest.id] ?? { tags: [], severity: 'none', note: '' },
  }));

  return {
    byEvent,
    byGuest,
    songRequests: state.songRequests.filter((song) => song.trim().length > 0),
    note: state.note.trim(),
    email: state.email.trim(),
    declineAll: isDeclineAll(state, party),
  };
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  // Deliberately permissive: one @, a dot in the domain, no whitespace.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/** Can the guest move forward from `step`? Step 3 needs all answers; step 5 needs a valid email. */
export function canAdvance(state: WizardState, party: WizardParty, step: number): boolean {
  if (step === 3) return isEventStepComplete(state, party);
  if (step === 5) return isValidEmail(state.email);
  return true;
}
