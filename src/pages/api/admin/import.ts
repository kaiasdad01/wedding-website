import type { APIRoute } from 'astro';
import { requireAdmin } from '../../../lib/admin-auth';
import {
  AIRTABLE_TABLES,
  AirtableConfigError,
  AirtableRequestError,
  createAirtableClient,
  type RsvpGuestFields,
  type RsvpPartyFields,
} from '../../../lib/airtable';
import { buildImportPlan, parseImportCsv } from '../../../lib/rsvp-csv';

export const prerender = false;

function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } });
}

export const POST: APIRoute = async ({ request }) => {
  const denied = requireAdmin(request, Date.now());
  if (denied) return denied;

  let csv = '';
  try {
    const body = (await request.json()) as { csv?: string };
    csv = String(body?.csv ?? '');
  } catch {
    return json({ ok: false, error: 'invalid_json', message: 'Could not read the upload.' }, { status: 400 });
  }

  const parsed = parseImportCsv(csv);
  if (parsed.errors.length) {
    return json({ ok: false, error: 'invalid_csv', message: 'The CSV had problems.', issues: parsed.errors }, { status: 400 });
  }
  if (parsed.rows.length === 0) {
    return json({ ok: false, error: 'empty_csv', message: 'No guest rows found.' }, { status: 400 });
  }

  try {
    const airtable = createAirtableClient();
    const [parties, guests, events] = await Promise.all([
      airtable.listParties(),
      airtable.listGuests(),
      airtable.listEvents(),
    ]);

    const plan = buildImportPlan(parsed.rows, { parties, guests, events });

    // 1. Create new parties, capturing their record ids; update existing ones.
    const keyToRecordId = new Map<string, string>();
    const newParties = plan.parties.filter((p) => !p.existingRecordId);
    const created = await airtable.createRecordsReturning<RsvpPartyFields>(
      AIRTABLE_TABLES.party,
      newParties.map((p) => ({
        fields: {
          id: p.partyKey,
          displayName: p.displayName,
          email: p.email || undefined,
          invitedEventIds: p.invitedEventRecordIds,
          editToken: crypto.randomUUID(),
        },
      })),
    );
    newParties.forEach((p, i) => {
      const record = created[i];
      if (record) keyToRecordId.set(p.partyKey, record.id);
    });

    const partyUpdates = plan.parties
      .filter((p) => p.existingRecordId)
      .map((p) => {
        keyToRecordId.set(p.partyKey, p.existingRecordId as string);
        const fields: RsvpPartyFields = {
          displayName: p.displayName,
          invitedEventIds: p.invitedEventRecordIds,
        };
        if (p.email) fields.email = p.email;
        if (p.mintEditToken) fields.editToken = crypto.randomUUID();
        return { id: p.existingRecordId as string, fields };
      });
    await airtable.updateRecords<RsvpPartyFields>(AIRTABLE_TABLES.party, partyUpdates);

    // 2. Create/update guests linked to their party.
    const guestCreates: Array<{ fields: RsvpGuestFields }> = [];
    const guestUpdates: Array<{ id: string; fields: RsvpGuestFields }> = [];
    for (const g of plan.guests) {
      const partyRecordId = keyToRecordId.get(g.partyKey);
      if (!partyRecordId) continue;
      const fields: RsvpGuestFields = {
        party: [partyRecordId],
        firstName: g.firstName,
        lastName: g.lastName,
        aliases: g.aliases,
        isPlusOne: g.isPlusOne,
      };
      if (g.existingRecordId) guestUpdates.push({ id: g.existingRecordId, fields });
      // `id` is a display label for the Airtable UI (primary field), not an identifier.
      else guestCreates.push({ fields: { id: `${g.firstName} ${g.lastName}`.trim(), ...fields } });
    }
    await airtable.createRecords<RsvpGuestFields>(AIRTABLE_TABLES.guest, guestCreates);
    await airtable.updateRecords<RsvpGuestFields>(AIRTABLE_TABLES.guest, guestUpdates);

    return json({ ok: true, summary: plan.summary, unknownEvents: plan.unknownEvents });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      return json({ ok: false, error: 'missing_airtable_config', message: 'Airtable is not configured.' }, { status: 500 });
    }
    if (error instanceof AirtableRequestError) {
      return json({ ok: false, error: 'airtable_request_failed', message: `Import failed: ${error.message}` }, { status: 503 });
    }
    console.warn(`[admin-import] ${error instanceof Error ? error.message : 'unknown error'}`);
    return json({ ok: false, error: 'unexpected_error', message: 'Import failed.' }, { status: 500 });
  }
};
