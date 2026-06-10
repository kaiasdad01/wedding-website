import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin-auth';
import { AirtableConfigError, AirtableRequestError, createAirtableClient } from '../../../lib/airtable';

export const prerender = false;

function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } });
}

export const GET: APIRoute = async ({ request }) => {
  const denied = requireAdmin(request, Date.now());
  if (denied) return denied;

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
    ]);
    const eventName = new Map(events.map((e) => [e.airtableId, e.name]));

    const detail = parties
      .map((party) => ({
        partyId: party.partyId,
        displayName: party.displayName,
        email: party.email,
        submitted: party.submitted,
        invitedEvents: party.invitedEventRecordIds
          .map((id) => eventName.get(id))
          .filter((n): n is string => Boolean(n)),
        guests: guests
          .filter((g) => g.partyRecordId === party.airtableId)
          .map((g) => ({
            name: `${g.firstName} ${g.lastName}`.trim(),
            aliases: g.aliases,
            isPlusOne: g.isPlusOne,
            dietaryTags: g.dietaryTags,
            dietarySeverity: g.dietarySeverity,
            dietaryNote: g.dietaryNote,
          })),
      }))
      .sort((a, b) => Number(a.submitted) - Number(b.submitted) || a.displayName.localeCompare(b.displayName));

    return json({ ok: true, parties: detail });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      return json({ ok: false, error: 'missing_airtable_config', message: 'Airtable is not configured.' }, { status: 500 });
    }
    if (error instanceof AirtableRequestError) {
      return json({ ok: false, error: 'airtable_request_failed', message: 'Could not load parties.' }, { status: 503 });
    }
    console.warn(`[admin-parties] ${error instanceof Error ? error.message : 'unknown error'}`);
    return json({ ok: false, error: 'unexpected_error', message: 'Could not load parties.' }, { status: 500 });
  }
};
