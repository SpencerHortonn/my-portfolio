// Paid shop orders: turning a finished Stripe checkout into a private download.
import crypto from 'node:crypto';
import { Resend } from 'resend';
import { getShopProduct, query, queryOne, type ShopProduct } from './db';
import type { CheckoutSession } from './stripe';
import { SITE } from './content';

export interface ShopOrder {
  id: number;
  stripe_session_id: string;
  product_id: number | null;
  email: string;
  amount_cents: number;
  currency: string;
  download_token: string;
  downloads: number;
  emailed: boolean;
  created_at: string;
}

export const getOrderByToken = (token: string) => queryOne<ShopOrder>('select * from shop_orders where download_token=$1', [token]);
export const countDownload = (id: number) => query('update shop_orders set downloads = downloads + 1 where id=$1', [id]).then(() => undefined);
export const listOrders = () =>
  query<ShopOrder & { product_title: string | null }>(
    'select o.*, p.title as product_title from shop_orders o left join shop_products p on p.id = o.product_id order by o.created_at desc limit 200',
  );

/**
 * Records a paid checkout once (the thank-you page and Stripe's webhook can
 * both call this; whichever comes first wins) and emails the buyer their link.
 */
export async function fulfill(session: CheckoutSession, origin: string): Promise<{ order: ShopOrder; product: ShopProduct | null } | null> {
  if (session.payment_status !== 'paid') return null;
  const productId = Number(session.metadata?.product_id) || null;
  await query(
    `insert into shop_orders (stripe_session_id, product_id, email, amount_cents, currency, download_token)
     values ($1,$2,$3,$4,$5,$6) on conflict (stripe_session_id) do nothing`,
    [session.id, productId, session.customer_details?.email || '', session.amount_total || 0, session.currency || 'usd', crypto.randomBytes(24).toString('base64url')],
  );
  const order = (await queryOne<ShopOrder>('select * from shop_orders where stripe_session_id=$1', [session.id]))!;
  const product = order.product_id ? await getShopProduct(order.product_id) : null;

  // Claim the email so it's sent exactly once.
  const claimed = await query('update shop_orders set emailed = true where id=$1 and emailed = false returning id', [order.id]);
  if (claimed.length && order.email && product) {
    try {
      await sendDownloadEmail(order.email, product, `${origin}/shop/download/${order.download_token}`);
    } catch (err) {
      console.error('Download email failed:', err);
      await query('update shop_orders set emailed = false where id=$1', [order.id]);
    }
  }
  return { order, product };
}

async function sendDownloadEmail(to: string, product: ShopProduct, link: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY not set — buyer saw the link on the thank-you page only');
  const from = process.env.SHOP_EMAIL_FROM || 'Spencer Lane <onboarding@resend.dev>';
  await new Resend(apiKey).emails.send({
    from,
    to,
    replyTo: SITE.email,
    subject: `Your download: ${product.title}`,
    text: `Thanks for buying ${product.title}.\n\nDownload it here (keep this link — it keeps working):\n${link}\n\nAny trouble, just reply to this email.\n\n${SITE.name}`,
  });
}
