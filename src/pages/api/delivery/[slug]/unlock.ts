import type { APIRoute } from 'astro';
import { checkGalleryPassword, getGalleryBySlug, grantAccess } from '../../../../lib/delivery';

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies, redirect }) => {
  const gallery = await getGalleryBySlug(params.slug || '');
  if (!gallery) return new Response('Not found', { status: 404 });
  const form = await request.formData();
  const ok = await checkGalleryPassword(gallery, String(form.get('password') || ''));
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return redirect(`/delivery/${gallery.slug}?wrong`, 303);
  }
  grantAccess(cookies, gallery);
  return redirect(`/delivery/${gallery.slug}`, 303);
};
