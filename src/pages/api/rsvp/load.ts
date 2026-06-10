import type { APIRoute } from 'astro';
import {
  AirtableConfigError,
  AirtableRequestError,
  createAirtableClient,
  type RsvpEvent,
  type RsvpGuest,
  type RsvpParty,
} from '../../../lib/airtable';
import { DIETARY_TAG_TO_AIRTABLE } from '../../../lib/rsvp-submit';

export const prerender = false;

// Airtable dietary choice -> wizard tag id (inverse of the submit mapping).
const AIRTABLE_TO_TAG: Record<string, string> = Object.fromEntries(
  Object.entries(DIETARY_TAG_TO_AIRTABLE).map(([tag, choice]) => [choice, tag]),
);

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, {
    ...init,
    headers: { 'Cache-Control': 'no-store', ...init?.headers },
  });
}

function sanitizeParty(party: RsvpParty, guests: RsvpGuest[], events: RsvpEvent[]) {
  const invitedEvents = party.invitedEventRecordIds
    .map((recordId) => events.find((e) => e.airtableId === recordId))
    .filter((e): e is RsvpEvent => Boolean(e))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((e) => ({
      id: e.eventId,
      name: e.name,
      day: e.day,
      date: e.date,
      time: e.time,
      venue: e.venue,
      allowsChildren: e.allowsChildren,
      sortOrder: e.sortOrder,
    }));

  return {
    id: party.partyId,
    displayName: party.displayName,
    submitted: party.submitted,
    guests: guests
      .filter((g) => g.partyRecordId === party.airtableId)
      .map((g) => ({
        id: g.guestId,
        firstName: g.firstName,
        lastName: g.lastName,
        fullName: `${g.firstName} ${g.lastName}`.trim(),
        isPlusOne: g.isPlusOne,
      })),
    invitedEvents,
  };
}

export const GET: APIRoute = async ({ url }) => {
  const token = url.searchParams.get('token')?.trim() ?? '';
  if (!token) {
    return jsonResponse(
      { ok: false, error: 'missing_token', message: 'This edit link is missing its token.' },
      { status: 400 },
    );
  }

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events, attendance, children] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
      airtable.listAttendance(),
      airtable.listChildAttendance(),
    ]);

    const party = parties.find((p) => p.editToken && p.editToken === token);
    if (!party) {
      return jsonResponse(
        { ok: false, error: 'invalid_token', message: 'This edit link is no longer valid. Look up your name to RSVP.' },
        { status: 404 },
      );
    }

    const partyGuests = guests.filter((g) => g.partyRecordId === party.airtableId);
    const recordToGuestId = new Map(partyGuests.map((g) => [g.airtableId, g.guestId]));
    const invitedEvents = events.filter((e) => party.invitedEventRecordIds.includes(e.airtableId));
    const recordToEventId = new Map(invitedEvents.map((e) => [e.airtableId, e.eventId]));

    const attendanceByEvent: Record<string, Record<string, boolean>> = {};
    for (const row of attendance) {
      if (row.partyRecordId !== party.airtableId) continue;
      const eventId = row.eventRecordId ? recordToEventId.get(row.eventRecordId) : undefined;
      const guestId = row.guestRecordId ? recordToGuestId.get(row.guestRecordId) : undefined;
      if (!eventId || !guestId) continue;
      (attendanceByEvent[eventId] ??= {})[guestId] = row.attending;
    }

    const childCounts: Record<string, number> = {};
    for (const row of children) {
      if (row.partyRecordId !== party.airtableId) continue;
      const eventId = row.eventRecordId ? recordToEventId.get(row.eventRecordId) : undefined;
      if (eventId) childCounts[eventId] = row.count;
    }

    const dietary: Record<string, { tags: string[]; severity: string; note: string }> = {};
    for (const guest of partyGuests) {
      dietary[guest.guestId] = {
        tags: guest.dietaryTags
          .map((choice) => AIRTABLE_TO_TAG[choice])
          .filter((tag): tag is string => Boolean(tag)),
        severity: guest.dietarySeverity || 'none',
        note: guest.dietaryNote,
      };
    }

    return jsonResponse({
      ok: true,
      party: sanitizeParty(party, guests, events),
      selections: {
        attendance: attendanceByEvent,
        childCounts,
        dietary,
        songRequests: party.songRequests ? party.songRequests.split('\n').filter(Boolean) : [],
        note: party.note,
        email: party.email,
      },
    });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      return jsonResponse(
        { ok: false, error: 'missing_airtable_config', message: 'RSVP editing is not configured yet.' },
        { status: 500 },
      );
    }
    if (error instanceof AirtableRequestError) {
      return jsonResponse(
        { ok: false, error: 'airtable_request_failed', message: 'We could not load your RSVP. Please try again.' },
        { status: 503 },
      );
    }
    console.warn(
      `[rsvp-load] Unexpected error: ${error instanceof Error ? error.message : 'Unknown load error.'}`,
    );
    return jsonResponse(
      { ok: false, error: 'unexpected_error', message: 'We could not load your RSVP. Please try again.' },
      { status: 500 },
    );
  }
};
