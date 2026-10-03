import type { APIRoute } from 'astro';
import jmStamp from '../../../assets/images/jm-stamp.png';
import {
  AirtableConfigError,
  AirtableRequestError,
  AIRTABLE_TABLES,
  createAirtableClient,
  type RsvpAttendanceFields,
  type RsvpChildAttendanceFields,
  type RsvpPartyFields,
} from '../../../lib/airtable';
import { buildRecapModel, sendConfirmationEmail, type RecapLinks } from '../../../lib/rsvp-email';
import { validateSubmission, type SubmissionRequest } from '../../../lib/rsvp-submit';

export const prerender = false;

const WINDOW_MS = 60_000;
const MAX_SUBMITS_PER_WINDOW = 12;
const submitBuckets = new Map<string, { count: number; resetAt: number }>();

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
  for (const [bucketKey, bucket] of submitBuckets) {
    if (bucket.resetAt <= now) submitBuckets.delete(bucketKey);
  }
  const bucket = submitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    submitBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_SUBMITS_PER_WINDOW;
}

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, {
    ...init,
    headers: { 'Cache-Control': 'no-store', ...init?.headers },
  });
}

function buildLinks(origin: string, token: string): RecapLinks {
  const base = origin.replace(/\/$/, '');
  const logoPath = typeof jmStamp === 'string' ? jmStamp : jmStamp.src;
  return {
    edit: `${base}/rsvp?token=${encodeURIComponent(token)}`,
    itinerary: `${base}/itinerary?token=${encodeURIComponent(token)}`,
    logo: new URL(logoPath, base).href,
    stay: `${base}/stay`,
    boulder: `${base}/boulder`,
    hotel: 'https://book.passkey.com/go/DiFilippoDwyer',
  };
}

export const POST: APIRoute = async ({ request }) => {
  if (rateLimited(request)) {
    return jsonResponse(
      { ok: false, error: 'rate_limited', message: 'Too many attempts. Please wait a minute and try again.' },
      { status: 429 },
    );
  }

  let payload: SubmissionRequest;
  try {
    payload = (await request.json()) as SubmissionRequest;
  } catch {
    return jsonResponse(
      { ok: false, error: 'invalid_json', message: 'We could not read your RSVP. Please try again.' },
      { status: 400 },
    );
  }

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
    ]);

    const validation = validateSubmission(payload, { parties, guests, events });
    if (!validation.ok) {
      return jsonResponse({ ok: false, error: validation.error, message: validation.message }, { status: 400 });
    }

    const { plan, party } = validation;

    // Replace prior answers for this party so a re-submit never duplicates.
    const [existingAttendance, existingChildren] = await Promise.all([
      airtable.listAttendance(),
      airtable.listChildAttendance(),
    ]);
    await airtable.deleteRecords(
      AIRTABLE_TABLES.attendance,
      existingAttendance.filter((a) => a.partyRecordId === party.airtableId).map((a) => a.airtableId),
    );
    await airtable.deleteRecords(
      AIRTABLE_TABLES.childAttendance,
      existingChildren.filter((c) => c.partyRecordId === party.airtableId).map((c) => c.airtableId),
    );

    // `id` is each row's primary field in Airtable — write a readable label
    // so the table doesn't show "Unnamed record".
    const guestName = new Map(guests.map((g) => [g.airtableId, `${g.firstName} ${g.lastName}`.trim()]));
    const eventName = new Map(events.map((e) => [e.airtableId, e.name]));

    await airtable.createRecords<RsvpAttendanceFields>(
      AIRTABLE_TABLES.attendance,
      plan.attendanceWrites.map((w) => ({
        fields: {
          id: `${guestName.get(w.guestRecordId) ?? 'Guest'} — ${eventName.get(w.eventRecordId) ?? 'Event'} (${w.attending ? 'Yes' : 'No'})`,
          party: [w.partyRecordId],
          guest: [w.guestRecordId],
          event: [w.eventRecordId],
          attending: w.attending,
        },
      })),
    );
    await airtable.createRecords<RsvpChildAttendanceFields>(
      AIRTABLE_TABLES.childAttendance,
      plan.childWrites.map((w) => ({
        fields: {
          id: `${party.displayName} — ${eventName.get(w.eventRecordId) ?? 'Event'} (${w.count} kid${w.count === 1 ? '' : 's'})`,
          party: [w.partyRecordId],
          event: [w.eventRecordId],
          count: w.count,
        },
      })),
    );

    const token = party.editToken || crypto.randomUUID();
    await airtable.updateRecords<RsvpPartyFields>(AIRTABLE_TABLES.party, [
      {
        id: party.airtableId,
        fields: {
          email: plan.partyEmail,
          editToken: token,
          submitted: true,
          submittedAt: new Date().toISOString(),
          dietaryNotes: plan.dietaryNotes,
          songRequests: plan.songRequests,
          note: plan.note,
        },
      },
    ]);

    const origin = new URL(request.url).origin;
    const model = buildRecapModel({ party, guests, events, plan, links: buildLinks(origin, token) });
    const email = await sendConfirmationEmail(model);
    if (!email.sent) {
      console.info(`[rsvp-submit] confirmation email not sent (${email.reason ?? 'unknown'})`);
    }

    return jsonResponse({
      ok: true,
      emailSent: email.sent,
      itineraryUrl: `/itinerary?token=${encodeURIComponent(token)}`,
    });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      console.warn(`[rsvp-submit] ${error.message}`);
      return jsonResponse(
        { ok: false, error: 'missing_airtable_config', message: 'RSVP submission is not configured yet.' },
        { status: 500 },
      );
    }
    if (error instanceof AirtableRequestError) {
      console.warn(`[rsvp-submit] Airtable request failed: ${error.message}`);
      return jsonResponse(
        { ok: false, error: 'airtable_request_failed', message: "We couldn't save your RSVP. Please try again." },
        { status: 503 },
      );
    }
    console.warn(
      `[rsvp-submit] Unexpected error: ${error instanceof Error ? error.message : 'Unknown submit error.'}`,
    );
    return jsonResponse(
      { ok: false, error: 'unexpected_error', message: "We couldn't save your RSVP. Please try again." },
      { status: 500 },
    );
  }
};
