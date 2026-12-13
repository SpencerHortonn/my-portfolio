import type { APIRoute } from 'astro';
import { fulfill } from '../../../lib/orders';
import { getCheckoutSession, verifyWebhook } from '../../../lib/stripe';

export const prerender = false;

// Stripe calls this when a checkout is paid, so the buyer gets their email even
// if they close the tab before the thank-you page loads.
export const POST: APIRoute = async ({ request, url }) => {
  const payload = await request.text();
  if (!verifyWebhook(payload, request.headers.get('stripe-signature'))) return new Response('Bad signature', { status: 400 });
  const event = JSON.parse(payload);
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    // Re-read the session from Stripe rather than trusting the event body.
    const session = await getCheckoutSession(event.data.object.id);
    await fulfill(session, process.env.SITE_ORIGIN || url.origin);
  }
  return new Response('ok');
};
