// Server-side validation + write-planning for POST /api/rsvp/submit (Slice 4).
// Pure logic — no Airtable/network here — so it can be unit-tested. The endpoint
// loads the guest list, calls validateSubmission, then executes the returned plan.
import type { RsvpEvent, RsvpGuest, RsvpParty } from './airtable';
import { isValidEmail } from './rsvp-wizard';

export interface SubmissionAttendance {
  guestId: string;
  eventId: string;
  attending: boolean;
}

export interface SubmissionChild {
  eventId: string;
  count: number;
}

export interface SubmissionDietary {
  tags: string[];
  severity: string;
  note: string;
}

export interface SubmissionRequest {
  partyId: string;
  email: string;
  attendances: SubmissionAttendance[];
  children: SubmissionChild[];
  dietaryByGuest: Record<string, SubmissionDietary>;
  songRequests: string[];
  note: string;
}

/** Wizard tag id -> Airtable `dietaryTags` multi-select choice name. */
export const DIETARY_TAG_TO_AIRTABLE: Record<string, string> = {
  vegetarian: 'veg',
  vegan: 'vegan',
  'gluten-free': 'GF',
  'dairy-free': 'DF',
  'nut-allergy': 'nut allergy',
  other: 'other',
};

const VALID_SEVERITIES = new Set(['allergy', 'preference', 'none']);

export function mapDietaryTags(tags: string[]): string[] {
  const mapped: string[] = [];
  for (const tag of tags) {
    const choice = DIETARY_TAG_TO_AIRTABLE[tag];
    if (choice && !mapped.includes(choice)) mapped.push(choice);
  }
  return mapped;
}

export interface AttendanceWrite {
  partyRecordId: string;
  guestRecordId: string;
  eventRecordId: string;
  attending: boolean;
}

export interface ChildWrite {
  partyRecordId: string;
  eventRecordId: string;
  count: number;
}

export interface GuestDietaryUpdate {
  guestRecordId: string;
  dietaryTags: string[];
  dietarySeverity: string;
  dietaryNote: string;
}

export interface SubmissionPlan {
  partyRecordId: string;
  attendanceWrites: AttendanceWrite[];
  childWrites: ChildWrite[];
  guestUpdates: GuestDietaryUpdate[];
  partyEmail: string;
  songRequests: string;
  note: string;
}

export type SubmissionValidation =
  | { ok: true; plan: SubmissionPlan; party: RsvpParty }
  | { ok: false; error: string; message: string };

function invalid(error: string, message: string): SubmissionValidation {
  return { ok: false, error, message };
}

/**
 * Re-validate a submission against the authoritative guest list and resolve
 * client-facing slug ids to Airtable record ids. Never trusts the client:
 * party must exist, every guest must belong to it, every event must be in the
 * invite set, and no children may be recorded for an adults-only event.
 */
export function validateSubmission(
  request: SubmissionRequest,
  data: { parties: RsvpParty[]; guests: RsvpGuest[]; events: RsvpEvent[] },
): SubmissionValidation {
  if (!request || typeof request.partyId !== 'string' || !request.partyId.trim()) {
    return invalid('missing_party', 'We could not tell which party this RSVP is for.');
  }

  if (!isValidEmail(request.email ?? '')) {
    return invalid('invalid_email', 'A valid email is required so we can confirm your RSVP.');
  }

  const party = data.parties.find((p) => p.partyId === request.partyId);
  if (!party) {
    return invalid('unknown_party', 'We could not find that invitation. Please look up your name again.');
  }

  const partyGuests = data.guests.filter((g) => g.partyRecordId === party.airtableId);
  const guestById = new Map(partyGuests.map((g) => [g.guestId, g]));
  const eventById = new Map(data.events.map((e) => [e.eventId, e]));
  const invitedEventRecordIds = new Set(party.invitedEventRecordIds);

  // --- Attendance: dedupe by guest×event, validate references ---
  const attendanceByPair = new Map<string, AttendanceWrite>();
  for (const row of request.attendances ?? []) {
    const guest = guestById.get(row.guestId);
    if (!guest) {
      return invalid('guest_not_in_party', 'One of the guests does not belong to this invitation.');
    }
    const event = eventById.get(row.eventId);
    if (!event || !invitedEventRecordIds.has(event.airtableId)) {
      return invalid('event_not_invited', 'One of the events is not part of this invitation.');
    }
    attendanceByPair.set(`${guest.airtableId}:${event.airtableId}`, {
      partyRecordId: party.airtableId,
      guestRecordId: guest.airtableId,
      eventRecordId: event.airtableId,
      attending: Boolean(row.attending),
    });
  }

  // --- Children: only on invited, kid-friendly events; positive counts only ---
  const childByEvent = new Map<string, ChildWrite>();
  for (const row of request.children ?? []) {
    const count = Math.max(0, Math.floor(Number(row.count) || 0));
    if (count === 0) continue;
    const event = eventById.get(row.eventId);
    if (!event || !invitedEventRecordIds.has(event.airtableId)) {
      return invalid('event_not_invited', 'One of the events is not part of this invitation.');
    }
    if (!event.allowsChildren) {
      return invalid('children_not_allowed', `${event.name} is an adults-only event.`);
    }
    childByEvent.set(event.airtableId, {
      partyRecordId: party.airtableId,
      eventRecordId: event.airtableId,
      count,
    });
  }

  // --- Dietary: stored per guest; map tags, validate severity ---
  const guestUpdates: GuestDietaryUpdate[] = [];
  for (const guest of partyGuests) {
    const dietary = request.dietaryByGuest?.[guest.guestId];
    const tags = dietary ? mapDietaryTags(dietary.tags ?? []) : [];
    const severity =
      dietary && VALID_SEVERITIES.has(dietary.severity) ? dietary.severity : 'none';
    const dietaryNote = dietary ? String(dietary.note ?? '').trim() : '';
    guestUpdates.push({
      guestRecordId: guest.airtableId,
      dietaryTags: tags,
      dietarySeverity: severity,
      dietaryNote,
    });
  }

  const songRequests = (request.songRequests ?? [])
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
    .join('\n');

  return {
    ok: true,
    party,
    plan: {
      partyRecordId: party.airtableId,
      attendanceWrites: Array.from(attendanceByPair.values()),
      childWrites: Array.from(childByEvent.values()),
      guestUpdates,
      partyEmail: request.email.trim(),
      songRequests,
      note: String(request.note ?? '').trim(),
    },
  };
}
