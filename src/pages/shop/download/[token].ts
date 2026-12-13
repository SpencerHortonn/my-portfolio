import type { APIRoute } from 'astro';
import { getShopProduct } from '../../../lib/db';
import { countDownload, getOrderByToken } from '../../../lib/orders';
import { downloadUrl } from '../../../lib/storage';

export const prerender = false;

// A buyer's personal download link (from the thank-you page and their email).
export const GET: APIRoute = async ({ params, redirect }) => {
  const order = await getOrderByToken(params.token || '');
  const product = order?.product_id ? await getShopProduct(order.product_id) : null;
  if (!order || !product) return new Response('This download link is not valid.', { status: 404 });
  await countDownload(order.id);
  if (product.file_key) {
    const ext = product.file_key.split('.').pop();
    const name = `${product.slug}${ext && ext !== product.file_key ? `.${ext}` : ''}`;
    return redirect(await downloadUrl(product.file_key, name, 3600), 302);
  }
  if (product.file_url) return redirect(product.file_url, 302);
  return new Response('The file for this product is missing — please reply to your receipt email.', { status: 404 });
};
