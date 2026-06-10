import type { APIRoute } from 'astro';
import {
  AirtableConfigError,
  AirtableRequestError,
  createAirtableClient,
  type RsvpAttendance,
  type RsvpEvent,
  type RsvpGuest,
  type RsvpParty,
} from '../../../lib/airtable';
import { lookupPartyByName, type SanitizedPartyPayload } from '../../../lib/rsvp-lookup';

export const prerender = false;

const WINDOW_MS = 60_000;
const MAX_LOOKUPS_PER_WINDOW = 20;
const lookupBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneExpiredBuckets(now: number): void {
  for (const [key, bucket] of lookupBuckets) {
    if (bucket.resetAt <= now) {
      lookupBuckets.delete(key);
    }
  }
}

function clientKey(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

function rateLimited(request: Request): boolean {
  const key = clientKey(request);
  const now = Date.now();
  pruneExpiredBuckets(now);

  const bucket = lookupBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    lookupBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }

  bucket.count += 1;
  return bucket.count > MAX_LOOKUPS_PER_WINDOW;
}

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, {
    ...init,
    headers: {
      'Cache-Control': 'no-store',
      ...init?.headers,
    },
  });
}

/**
 * Saved answers for a party that already submitted, so a guest can get their
 * RSVP back just by re-typing their name (the wizard keeps no client state).
 * Same shape the edit-token load endpoint returns.
 */
function buildSelections(
  payload: SanitizedPartyPayload,
  data: { parties: RsvpParty[]; guests: RsvpGuest[]; events: RsvpEvent[]; attendance: RsvpAttendance[] },
) {
  const party = data.parties.find((p) => p.partyId === payload.id);
  if (!party) return undefined;

  const partyGuests = data.guests.filter((g) => g.partyRecordId === party.airtableId);
  const recordToGuestId = new Map(partyGuests.map((g) => [g.airtableId, g.guestId]));
  const invitedEvents = data.events.filter((e) => party.invitedEventRecordIds.includes(e.airtableId));
  const recordToEventId = new Map(invitedEvents.map((e) => [e.airtableId, e.eventId]));

  const attendanceByEvent: Record<string, Record<string, boolean>> = {};
  for (const row of data.attendance) {
    if (row.partyRecordId !== party.airtableId) continue;
    const eventId = row.eventRecordId ? recordToEventId.get(row.eventRecordId) : undefined;
    const guestId = row.guestRecordId ? recordToGuestId.get(row.guestRecordId) : undefined;
    if (!eventId || !guestId) continue;
    (attendanceByEvent[eventId] ??= {})[guestId] = row.attending;
  }

  return {
    attendance: attendanceByEvent,
    dietaryNotes: party.dietaryNotes,
    songRequests: party.songRequests ? party.songRequests.split('\n').filter(Boolean) : [],
    note: party.note,
    email: party.email,
  };
}

export const GET: APIRoute = async ({ request, url }) => {
  const query = url.searchParams.get('q')?.trim() ?? '';

  if (!query) {
    return jsonResponse(
      {
        ok: false,
        error: 'missing_query',
        message: 'Enter the name on your invitation.',
      },
      { status: 400 },
    );
  }

  if (rateLimited(request)) {
    return jsonResponse(
      {
        ok: false,
        error: 'rate_limited',
        message: 'Too many lookup attempts. Please wait a minute and try again.',
      },
      { status: 429 },
    );
  }

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
    ]);
    const result = lookupPartyByName({ query, parties, guests, events });

    if (result.status === 'not_found') {
      console.info(`[rsvp-lookup] Miss for query: ${query}`);
    }

    // Prefill already-submitted parties with their saved answers.
    const matched =
      result.status === 'found' ? [result.party] : result.status === 'multiple' ? result.parties : [];
    if (matched.some((p) => p.submitted)) {
      const attendance = await airtable.listAttendance();
      for (const payload of matched) {
        if (!payload.submitted) continue;
        const selections = buildSelections(payload, { parties, guests, events, attendance });
        if (selections) (payload as SanitizedPartyPayload & { selections?: unknown }).selections = selections;
      }
    }

    return jsonResponse({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      console.warn(`[rsvp-lookup] ${error.message}`);
      return jsonResponse(
        {
          ok: false,
          error: 'missing_airtable_config',
          message: 'RSVP lookup is not configured.',
        },
        { status: 500 },
      );
    }

    if (error instanceof AirtableRequestError) {
      console.warn(`[rsvp-lookup] Airtable request failed: ${error.message}`);
      return jsonResponse(
        {
          ok: false,
          error: 'airtable_request_failed',
          message: 'RSVP lookup is unavailable. Please try again soon.',
        },
        { status: 503 },
      );
    }

    console.warn(
      `[rsvp-lookup] Unexpected error: ${
        error instanceof Error ? error.message : 'Unknown lookup error.'
      }`,
    );
    return jsonResponse(
      {
        ok: false,
        error: 'unexpected_error',
        message: 'RSVP lookup is unavailable. Please try again soon.',
      },
      { status: 500 },
    );
  }
};
