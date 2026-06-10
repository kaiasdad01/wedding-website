import type { APIRoute } from 'astro';
import {
  createSessionToken,
  getAdminEnv,
  isSecureRequest,
  passwordMatches,
  sessionCookie,
} from '../../../lib/admin-auth';

export const prerender = false;

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 8;
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

function rateLimited(request: Request, now: number): boolean {
  const key = clientKey(request);
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_ATTEMPTS;
}

function json(body: unknown, init?: ResponseInit): Response {
  return Response.json(body, {
    ...init,
    headers: { 'Cache-Control': 'no-store', ...init?.headers },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const now = Date.now();
  if (rateLimited(request, now)) {
    return json(
      { ok: false, error: 'rate_limited', message: 'Too many attempts. Wait a minute and try again.' },
      { status: 429 },
    );
  }

  const { password, secret } = getAdminEnv();
  if (!password || !secret) {
    return json(
      { ok: false, error: 'admin_not_configured', message: 'Admin is not configured yet.' },
      { status: 503 },
    );
  }

  let provided = '';
  try {
    const body = (await request.json()) as { password?: string };
    provided = String(body?.password ?? '');
  } catch {
    return json({ ok: false, error: 'invalid_json', message: 'Could not read request.' }, { status: 400 });
  }

  if (!passwordMatches(provided, password)) {
    return json({ ok: false, error: 'invalid_password', message: 'Incorrect password.' }, { status: 401 });
  }

  const token = createSessionToken(secret, now);
  return json({ ok: true }, { headers: { 'Set-Cookie': sessionCookie(token, isSecureRequest(request)) } });
};
