import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin-auth';
import { AirtableConfigError, AirtableRequestError, createAirtableClient } from '../../../lib/airtable';
import { buildAnalytics } from '../../../lib/rsvp-analytics';

export const prerender = false;

function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } });
}

export const GET: APIRoute = async ({ request }) => {
  const denied = requireAdmin(request, Date.now());
  if (denied) return denied;

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events, attendance, childAttendance] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
      airtable.listAttendance(),
      airtable.listChildAttendance(),
    ]);
    return json({ ok: true, analytics: buildAnalytics({ parties, guests, events, attendance, childAttendance }) });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      return json({ ok: false, error: 'missing_airtable_config', message: 'Airtable is not configured.' }, { status: 500 });
    }
    if (error instanceof AirtableRequestError) {
      return json({ ok: false, error: 'airtable_request_failed', message: 'Could not load analytics.' }, { status: 503 });
    }
    console.warn(`[admin-analytics] ${error instanceof Error ? error.message : 'unknown error'}`);
    return json({ ok: false, error: 'unexpected_error', message: 'Could not load analytics.' }, { status: 500 });
  }
};
