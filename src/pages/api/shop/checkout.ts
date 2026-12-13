import type { APIRoute } from 'astro';
import { getShopProductBySlug } from '../../../lib/db';
import { createCheckoutSession, stripeConfigured } from '../../../lib/stripe';

export const prerender = false;

// "Buy" button → Stripe's hosted checkout page.
export const POST: APIRoute = async ({ request, url, redirect }) => {
  const form = await request.formData();
  const product = await getShopProductBySlug(String(form.get('slug') || ''));
  if (!product || product.status !== 'active' || product.price_cents <= 0) return redirect('/shop', 303);
  if (!stripeConfigured()) return redirect(`/shop/${product.slug}?unavailable`, 303);
  try {
    const session = await createCheckoutSession(product, url.origin);
    return redirect(session.url!, 303);
  } catch (err) {
    console.error(err);
    return redirect(`/shop/${product.slug}?unavailable`, 303);
  }
};
