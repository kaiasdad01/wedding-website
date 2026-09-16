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

export interface SubmissionRequest {
  partyId: string;
  email: string;
  attendances: SubmissionAttendance[];
  children: SubmissionChild[];
  dietaryNotes: string;
  songRequests: string[];
  note: string;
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

export interface SubmissionPlan {
  partyRecordId: string;
  attendanceWrites: AttendanceWrite[];
  childWrites: ChildWrite[];
  partyEmail: string;
  dietaryNotes: string;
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
      return invalid('children_not_allowed', `Children can't be added for ${event.name}.`);
    }
    childByEvent.set(event.airtableId, {
      partyRecordId: party.airtableId,
      eventRecordId: event.airtableId,
      count,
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
      partyEmail: request.email.trim(),
      dietaryNotes: String(request.dietaryNotes ?? '').trim(),
      songRequests,
      note: String(request.note ?? '').trim(),
    },
  };
}
