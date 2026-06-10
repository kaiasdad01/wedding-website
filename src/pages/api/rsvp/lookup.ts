import type { APIRoute } from 'astro';
import {
  AirtableConfigError,
  AirtableRequestError,
  createAirtableClient,
} from '../../../lib/airtable';
import { lookupPartyByName } from '../../../lib/rsvp-lookup';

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
