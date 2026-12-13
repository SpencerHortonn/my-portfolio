import type { APIRoute } from 'astro';
import {
  addGalleryPhoto, createGallery, deleteGalleryPhotoRow, deleteGalleryRow, getGallery, getGalleryPhoto,
  listGalleryPhotos, setGalleryCover, updateGallery, type Gallery,
} from '../../../lib/delivery';
import { deleteObject, randomId, uploadUrl } from '../../../lib/storage';

export const prerender = false;
// (The middleware already requires the admin login for everything under /api/admin.)

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

function galleryFields(form: FormData) {
  const expires = String(form.get('expires_at') || '').trim();
  return {
    title: String(form.get('title') || '').trim() || 'Untitled gallery',
    client_name: String(form.get('client_name') || '').trim(),
    client_email: String(form.get('client_email') || '').trim(),
    message: String(form.get('message') || '').trim(),
    password: String(form.get('password') || ''),
    clearPassword: form.get('clear_password') === 'on',
    expires_at: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
    allow_download: form.get('allow_download') === 'on',
    status: (['draft', 'live', 'archived'].includes(String(form.get('status'))) ? String(form.get('status')) : 'live') as Gallery['status'],
  };
}

const safeName = (name: string) => name.replace(/[^\w.\- ()]+/g, '_').slice(-120) || 'photo.jpg';

export const POST: APIRoute = async ({ request, redirect }) => {
  // JSON calls come from the uploader script; forms from the admin pages.
  if ((request.headers.get('content-type') || '').includes('application/json')) {
    const body = await request.json();
    const gallery = await getGallery(Number(body.gallery));
    if (!gallery) return json({ error: 'gallery not found' }, 404);

    if (body.intent === 'presign') {
      // Three private uploads per photo: the original, a web preview and a thumbnail.
      const id = randomId(9);
      const name = safeName(String(body.filename || 'photo.jpg'));
      const folder = `galleries/${gallery.id}/${id}`;
      const keys = { original: `${folder}/${name}`, preview: `${folder}/preview.webp`, thumb: `${folder}/thumb.webp` };
      return json({
        keys,
        urls: { original: await uploadUrl(keys.original), preview: await uploadUrl(keys.preview), thumb: await uploadUrl(keys.thumb) },
      });
    }

    if (body.intent === 'add-photo') {
      const prefix = `galleries/${gallery.id}/`;
      if (![body.key_original, body.key_preview, body.key_thumb].every((k) => typeof k === 'string' && k.startsWith(prefix))) {
        return json({ error: 'bad keys' }, 400);
      }
      const photo = await addGalleryPhoto({
        gallery_id: gallery.id,
        filename: safeName(String(body.filename || 'photo.jpg')),
        key_original: body.key_original, key_preview: body.key_preview, key_thumb: body.key_thumb,
        width: Math.round(Number(body.width) || 0), height: Math.round(Number(body.height) || 0), bytes: Math.round(Number(body.bytes) || 0),
      });
      if (!gallery.cover_photo_id) await setGalleryCover(gallery.id, photo.id);
      return json({ id: photo.id });
    }
    return json({ error: 'unknown intent' }, 400);
  }

  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const id = Number(form.get('id'));

  if (intent === 'create') {
    const g = await createGallery(galleryFields(form));
    return redirect(`/admin/delivery/${g.id}`, 303);
  }
  if (intent === 'update') {
    await updateGallery(id, galleryFields(form));
    return redirect(`/admin/delivery/${id}?saved`, 303);
  }
  if (intent === 'delete-photo') {
    const photo = await getGalleryPhoto(id, Number(form.get('photo')));
    if (photo) {
      await Promise.all([photo.key_original, photo.key_preview, photo.key_thumb].map(deleteObject));
      await deleteGalleryPhotoRow(id, photo.id);
      const g = await getGallery(id);
      if (g?.cover_photo_id === photo.id) await setGalleryCover(id, null);
    }
    return redirect(`/admin/delivery/${id}#photos`, 303);
  }
  if (intent === 'cover') {
    await setGalleryCover(id, Number(form.get('photo')) || null);
    return redirect(`/admin/delivery/${id}#photos`, 303);
  }
  if (intent === 'delete') {
    const photos = await listGalleryPhotos(id);
    const keys = photos.flatMap((p) => [p.key_original, p.key_preview, p.key_thumb]);
    for (let i = 0; i < keys.length; i += 20) await Promise.all(keys.slice(i, i + 20).map(deleteObject));
    await deleteGalleryRow(id);
    return redirect('/admin/delivery', 303);
  }
  return redirect('/admin/delivery', 303);
};
