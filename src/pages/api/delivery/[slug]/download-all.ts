import type { APIRoute } from 'astro';
import { galleryAccess, getGalleryBySlug, listGalleryPhotos, logGalleryEvent, slugify } from '../../../../lib/delivery';
import { downloadUrl } from '../../../../lib/storage';

export const prerender = false;

// The list of private download links for "Download all" (or just the favorites).
export const POST: APIRoute = async ({ params, request, cookies }) => {
  const gallery = await getGalleryBySlug(params.slug || '');
  if (!gallery || galleryAccess(cookies, gallery) !== 'ok' || !gallery.allow_download) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const only = new Set<number>(Array.isArray(body?.ids) ? body.ids.map(Number) : []);
  const photos = (await listGalleryPhotos(gallery.id)).filter((p) => !only.size || only.has(p.id));
  await logGalleryEvent(gallery.id, 'download_all');
  const seen = new Map<string, number>();
  const files = await Promise.all(photos.map(async (p) => {
    // keep names unique inside the zip
    const n = seen.get(p.filename) || 0;
    seen.set(p.filename, n + 1);
    const name = n ? p.filename.replace(/(\.[^.]*)?$/, ` (${n})$1`) : p.filename;
    return { name, url: await downloadUrl(p.key_original, name, 6 * 3600), bytes: Number(p.bytes) };
  }));
  return new Response(JSON.stringify({ name: `${slugify(gallery.title)}${only.size ? '-favorites' : ''}`, files }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
