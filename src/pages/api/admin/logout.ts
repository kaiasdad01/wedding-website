import type { APIRoute } from 'astro';
import { clearCookie } from '../../../lib/admin-auth';

export const prerender = false;

export const POST: APIRoute = async () => {
  return Response.json(
    { ok: true },
    { headers: { 'Cache-Control': 'no-store', 'Set-Cookie': clearCookie() } },
  );
};
