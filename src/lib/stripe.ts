// Stripe Checkout for digital products (LUTs, presets), using Stripe's REST API
// directly so there's no extra dependency. Needs STRIPE_SECRET_KEY, and
// STRIPE_WEBHOOK_SECRET for the webhook (see README, "Shop").
import crypto from 'node:crypto';
import type { ShopProduct } from './db';

const API = 'https://api.stripe.com/v1';

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

async function stripe<T = any>(path: string, init: { method?: string; form?: Record<string, string> } = {}): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set — see README.');
  const res = await fetch(`${API}${path}`, {
    method: init.method || (init.form ? 'POST' : 'GET'),
    headers: { Authorization: `Bearer ${key}`, ...(init.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: init.form ? new URLSearchParams(init.form) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Stripe: ${data?.error?.message || res.status}`);
  return data as T;
}

export interface CheckoutSession {
  id: string;
  url: string | null;
  payment_status: 'paid' | 'unpaid' | 'no_payment_required';
  amount_total: number | null;
  currency: string | null;
  customer_details: { email: string | null } | null;
  metadata: Record<string, string>;
}

export function createCheckoutSession(product: ShopProduct, origin: string): Promise<CheckoutSession> {
  const form: Record<string, string> = {
    mode: 'payment',
    success_url: `${origin}/shop/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/shop/${product.slug}`,
    'metadata[product_id]': String(product.id),
    'line_items[0][quantity]': '1',
    customer_creation: 'if_required',
  };
  if (product.stripe_price_id) {
    form['line_items[0][price]'] = product.stripe_price_id;
  } else {
    form['line_items[0][price_data][currency]'] = product.currency || 'usd';
    form['line_items[0][price_data][unit_amount]'] = String(product.price_cents);
    form['line_items[0][price_data][product_data][name]'] = product.title;
    if (product.cover_image.startsWith('http')) form['line_items[0][price_data][product_data][images][0]'] = product.cover_image;
  }
  return stripe<CheckoutSession>('/checkout/sessions', { form });
}

export const getCheckoutSession = (id: string) => stripe<CheckoutSession>(`/checkout/sessions/${encodeURIComponent(id)}`);

/** Checks the Stripe-Signature header (https://docs.stripe.com/webhooks#verify-manually). */
export function verifyWebhook(payload: string, header: string | null, toleranceSec = 300): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]).filter((p) => p.length === 2 && p[0] !== 'v1'));
  const signatures = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return signatures.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
