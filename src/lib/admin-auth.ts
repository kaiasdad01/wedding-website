// Shared-password admin auth (Slice 5). A successful login mints an HMAC-signed
// session token stored in an http-only cookie; admin endpoints verify it before
// doing anything. Signing/verification is pure and unit-tested; the endpoints
// supply the secret + clock.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'wedding_admin_session';
export const DEFAULT_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface SessionPayload {
  exp: number;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

/** Mint a signed `<payload>.<sig>` token whose payload carries an expiry. */
export function createSessionToken(secret: string, now: number, ttlMs = DEFAULT_TTL_MS): string {
  const payload: SessionPayload = { exp: now + ttlMs };
  const encoded = base64url(JSON.stringify(payload));
  return `${encoded}.${sign(encoded, secret)}`;
}

/** Verify signature + expiry. Returns the payload, or null if invalid/expired. */
export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now: number,
): SessionPayload | null {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;

  const encoded = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(encoded, secret);

  // Constant-time compare; bail if lengths differ (timingSafeEqual throws).
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function isValidSession(token: string | undefined | null, secret: string, now: number): boolean {
  return verifySessionToken(token, secret, now) !== null;
}

/** Constant-time password comparison that tolerates length mismatch. */
export function passwordMatches(provided: string, expected: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** Whether the request is served over HTTPS (so we only set Secure when it
 *  actually applies — http://localhost would otherwise drop the cookie). */
export function isSecureRequest(request: Request): boolean {
  if (request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https') return true;
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function sessionCookie(token: string, secure: boolean, ttlMs = DEFAULT_TTL_MS): string {
  const maxAge = Math.floor(ttlMs / 1000);
  const secureFlag = secure ? ' Secure;' : '';
  return `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax;${secureFlag} Max-Age=${maxAge}`;
}

export function clearCookie(secure: boolean): string {
  const secureFlag = secure ? ' Secure;' : '';
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax;${secureFlag} Max-Age=0`;
}

export interface AdminEnv {
  password?: string;
  secret?: string;
}

export function getAdminEnv(): AdminEnv {
  return {
    password: import.meta.env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD,
    secret:
      import.meta.env.ADMIN_SESSION_SECRET ??
      process.env.ADMIN_SESSION_SECRET ??
      import.meta.env.ADMIN_PASSWORD ??
      process.env.ADMIN_PASSWORD,
  };
}

/** Guard for admin endpoints. Returns null when authorized, or a 401 Response. */
export function requireAdmin(request: Request, now: number): Response | null {
  const { secret } = getAdminEnv();
  if (!secret) {
    return Response.json(
      { ok: false, error: 'admin_not_configured', message: 'Admin is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const token = readCookie(request, ADMIN_COOKIE);
  if (!isValidSession(token, secret, now)) {
    return Response.json(
      { ok: false, error: 'unauthorized', message: 'Please sign in.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return null;
}
