import type { APIRoute } from 'astro';
import { clearCookie, isSecureRequest } from '../../../lib/admin-auth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  return Response.json(
    { ok: true },
    { headers: { 'Cache-Control': 'no-store', 'Set-Cookie': clearCookie(isSecureRequest(request)) } },
  );
};
