import type { APIRoute } from 'astro';
import { galleryAccess, getGalleryBySlug, getGalleryPhoto, logGalleryEvent } from '../../../../lib/delivery';
import { downloadUrl } from '../../../../lib/storage';

export const prerender = false;

// One full-resolution photo: checks access, then hands the browser a short-lived private link.
export const GET: APIRoute = async ({ params, url, cookies, redirect }) => {
  const gallery = await getGalleryBySlug(params.slug || '');
  if (!gallery || galleryAccess(cookies, gallery) !== 'ok' || !gallery.allow_download) return new Response('Not available', { status: 403 });
  const photo = await getGalleryPhoto(gallery.id, Number(url.searchParams.get('photo')));
  if (!photo) return new Response('Not found', { status: 404 });
  await logGalleryEvent(gallery.id, 'download', photo.id);
  return redirect(await downloadUrl(photo.key_original, photo.filename), 302);
};
