import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin-auth';
import { AirtableConfigError, AirtableRequestError, createAirtableClient } from '../../../lib/airtable';
import { buildVenueCsv } from '../../../lib/rsvp-csv';

export const prerender = false;

function jsonError(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export const GET: APIRoute = async ({ request, url }) => {
  const denied = requireAdmin(request, Date.now());
  if (denied) return denied;

  const eventId = url.searchParams.get('eventId')?.trim() ?? '';
  if (!eventId) {
    return jsonError({ ok: false, error: 'missing_event', message: 'eventId is required.' }, 400);
  }

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events, attendance, childAttendance] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
      airtable.listAttendance(),
      airtable.listChildAttendance(),
    ]);

    if (!events.some((e) => e.eventId === eventId)) {
      return jsonError({ ok: false, error: 'unknown_event', message: 'No such event.' }, 404);
    }

    const csv = buildVenueCsv(eventId, { parties, guests, events, attendance, childAttendance });
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="rsvp-${eventId}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      return jsonError({ ok: false, error: 'missing_airtable_config', message: 'Airtable is not configured.' }, 500);
    }
    if (error instanceof AirtableRequestError) {
      return jsonError({ ok: false, error: 'airtable_request_failed', message: 'Could not build the export.' }, 503);
    }
    console.warn(`[admin-export] ${error instanceof Error ? error.message : 'unknown error'}`);
    return jsonError({ ok: false, error: 'unexpected_error', message: 'Could not build the export.' }, 500);
  }
};
