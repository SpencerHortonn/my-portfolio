import type { APIRoute } from 'astro';
import { galleryAccess, getGalleryBySlug, setFavorite, visitorId } from '../../../../lib/delivery';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const gallery = await getGalleryBySlug(params.slug || '');
  if (!gallery || galleryAccess(cookies, gallery) !== 'ok') return new Response(null, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const photo = Number(body?.photo);
  if (!Number.isInteger(photo)) return new Response(null, { status: 400 });
  await setFavorite(gallery.id, photo, visitorId(cookies), Boolean(body?.on));
  return new Response(null, { status: 204 });
};
