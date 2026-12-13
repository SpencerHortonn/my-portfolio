import type { APIRoute } from 'astro';
import { recordPageView } from '../../lib/db';

// Page views for pages that are built ahead of time (they skip the middleware,
// so the browser pings here once per visit instead).
export const prerender = false;

const VISITOR_COOKIE_NAME = 'visitor_id';

export const POST: APIRoute = async ({ request, cookies }) => {
  let path = '/';
  let referrer = '';
  try {
    const body = await request.json();
    path = String(body?.path || '/').slice(0, 300);
    referrer = String(body?.referrer || '').slice(0, 500);
  } catch {}
  let visitorId = cookies.get(VISITOR_COOKIE_NAME)?.value;
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    cookies.set(VISITOR_COOKIE_NAME, visitorId, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
  }
  try {
    await recordPageView({ path, referrer, userAgent: request.headers.get('user-agent') || '', visitorId });
  } catch (err) {
    console.error('Failed to record page view:', err);
  }
  return new Response(null, { status: 204 });
};
