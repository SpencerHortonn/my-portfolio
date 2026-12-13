import type { APIRoute } from 'astro';
import { randomId, uploadUrl } from '../../../lib/storage';

export const prerender = false;

// A one-time private upload link for a shop product's file (admin only — see middleware).
export const POST: APIRoute = async ({ request }) => {
  const body = await request.json().catch(() => ({}));
  const name = String(body?.filename || 'file.zip').replace(/[^\w.\- ()]+/g, '_').slice(-120);
  const key = `shop/${randomId(9)}/${name}`;
  return new Response(JSON.stringify({ key, url: await uploadUrl(key) }), { headers: { 'Content-Type': 'application/json' } });
};
