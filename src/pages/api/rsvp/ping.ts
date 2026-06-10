import type { APIRoute } from 'astro';
import {
  AirtableConfigError,
  AirtableRequestError,
  createAirtableClient,
} from '../../../lib/airtable';

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const airtable = createAirtableClient();
    const event = await airtable.getFirstEvent();

    return Response.json({
      ok: true,
      airtableReachable: true,
      hasEventRecords: Boolean(event),
      message: event
        ? 'Read an Event record from Airtable.'
        : 'Airtable is reachable, but no Event records were found.',
    });
  } catch (error) {
    if (error instanceof AirtableConfigError) {
      console.warn(`[rsvp-ping] ${error.message}`);
      return Response.json(
        {
          ok: false,
          error: 'missing_airtable_config',
          message: 'RSVP backend is not configured.',
        },
        { status: 500 },
      );
    }

    if (error instanceof AirtableRequestError) {
      console.warn(`[rsvp-ping] Airtable request failed: ${error.message}`);
      return Response.json(
        {
          ok: false,
          error: 'airtable_request_failed',
          message: 'RSVP backend is unavailable.',
        },
        { status: error.status },
      );
    }

    console.warn(
      `[rsvp-ping] Unexpected error: ${
        error instanceof Error ? error.message : 'Unknown RSVP ping error.'
      }`,
    );
    return Response.json(
      {
        ok: false,
        error: 'unexpected_error',
        message: 'RSVP backend is unavailable.',
      },
      { status: 500 },
    );
  }
};
