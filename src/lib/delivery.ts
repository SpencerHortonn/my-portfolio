// Client photo delivery: private galleries at /delivery/<slug>.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { AstroCookies } from 'astro';
import { query, queryOne } from './db';
import { ADMIN_COOKIE_NAME, verifySessionToken } from './auth';

export interface Gallery {
  id: number;
  slug: string;
  title: string;
  client_name: string;
  client_email: string;
  message: string;
  password_hash: string;
  cover_photo_id: number | null;
  status: 'draft' | 'live' | 'archived';
  allow_download: boolean;
  expires_at: string | null;
  created_at: string;
}

export interface GalleryPhoto {
  id: number;
  gallery_id: number;
  filename: string;
  key_original: string;
  key_preview: string;
  key_thumb: string;
  width: number;
  height: number;
  bytes: number;
  sort_order: number;
  created_at: string;
}

export interface GalleryStats {
  photos: number;
  bytes: number;
  views: number;
  downloads: number;
  favorites: number;
}

// ── Galleries ────────────────────────────────────────────────────────────────

export function listGalleries(): Promise<(Gallery & GalleryStats)[]> {
  return query(`
    select g.*,
      (select count(*)::int from gallery_photos p where p.gallery_id = g.id) as photos,
      (select coalesce(sum(bytes), 0)::bigint from gallery_photos p where p.gallery_id = g.id) as bytes,
      (select count(*)::int from gallery_events e where e.gallery_id = g.id and e.kind = 'view') as views,
      (select count(*)::int from gallery_events e where e.gallery_id = g.id and e.kind <> 'view') as downloads,
      (select count(*)::int from gallery_favorites f where f.gallery_id = g.id) as favorites
    from galleries g order by g.created_at desc`);
}

export const getGallery = (id: number) => queryOne<Gallery>('select * from galleries where id = $1', [id]);
export const getGalleryBySlug = (slug: string) => queryOne<Gallery>('select * from galleries where slug = $1', [slug]);

export function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60) || 'gallery';
}

/** Gallery links get a short random tail so they can't be guessed from the title. */
export async function uniqueGallerySlug(title: string): Promise<string> {
  for (;;) {
    const slug = `${slugify(title)}-${crypto.randomBytes(3).toString('hex')}`;
    if (!(await getGalleryBySlug(slug))) return slug;
  }
}

export async function createGallery(g: { title: string; client_name: string; client_email: string; message: string; password?: string; expires_at: string | null; allow_download: boolean; status: Gallery['status'] }): Promise<Gallery> {
  const slug = await uniqueGallerySlug(g.title);
  const hash = g.password ? await bcrypt.hash(g.password, 10) : '';
  return (await queryOne<Gallery>(
    `insert into galleries (slug, title, client_name, client_email, message, password_hash, expires_at, allow_download, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
    [slug, g.title, g.client_name, g.client_email, g.message, hash, g.expires_at, g.allow_download, g.status],
  ))!;
}

export async function updateGallery(id: number, g: { title: string; client_name: string; client_email: string; message: string; password?: string; clearPassword?: boolean; expires_at: string | null; allow_download: boolean; status: Gallery['status'] }): Promise<void> {
  await query(
    `update galleries set title=$1, client_name=$2, client_email=$3, message=$4, expires_at=$5, allow_download=$6, status=$7 where id=$8`,
    [g.title, g.client_name, g.client_email, g.message, g.expires_at, g.allow_download, g.status, id],
  );
  if (g.password) await query('update galleries set password_hash=$1 where id=$2', [await bcrypt.hash(g.password, 10), id]);
  else if (g.clearPassword) await query(`update galleries set password_hash='' where id=$1`, [id]);
}

export const setGalleryCover = (id: number, photoId: number | null) =>
  query('update galleries set cover_photo_id=$1 where id=$2', [photoId, id]).then(() => undefined);

export const deleteGalleryRow = (id: number) => query('delete from galleries where id=$1', [id]).then(() => undefined);

// ── Photos ───────────────────────────────────────────────────────────────────

export const listGalleryPhotos = (galleryId: number) =>
  query<GalleryPhoto>('select * from gallery_photos where gallery_id=$1 order by sort_order, filename, id', [galleryId]);

export const getGalleryPhoto = (galleryId: number, photoId: number) =>
  queryOne<GalleryPhoto>('select * from gallery_photos where gallery_id=$1 and id=$2', [galleryId, photoId]);

export async function addGalleryPhoto(p: Omit<GalleryPhoto, 'id' | 'created_at' | 'sort_order'>): Promise<GalleryPhoto> {
  return (await queryOne<GalleryPhoto>(
    `insert into gallery_photos (gallery_id, filename, key_original, key_preview, key_thumb, width, height, bytes)
     values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
    [p.gallery_id, p.filename, p.key_original, p.key_preview, p.key_thumb, p.width, p.height, p.bytes],
  ))!;
}

export const deleteGalleryPhotoRow = (galleryId: number, photoId: number) =>
  query('delete from gallery_photos where gallery_id=$1 and id=$2', [galleryId, photoId]).then(() => undefined);

// ── Favorites & activity ─────────────────────────────────────────────────────

export const favoritesFor = (galleryId: number, visitor: string) =>
  query<{ photo_id: number }>('select photo_id from gallery_favorites where gallery_id=$1 and visitor=$2', [galleryId, visitor])
    .then((rows) => rows.map((r) => r.photo_id));

export const favoriteCounts = (galleryId: number) =>
  query<{ photo_id: number; n: number }>('select photo_id, count(*)::int as n from gallery_favorites where gallery_id=$1 group by photo_id', [galleryId]);

export async function setFavorite(galleryId: number, photoId: number, visitor: string, on: boolean): Promise<void> {
  if (on) {
    await query(
      `insert into gallery_favorites (photo_id, gallery_id, visitor)
       select id, gallery_id, $3 from gallery_photos where id=$1 and gallery_id=$2
       on conflict do nothing`,
      [photoId, galleryId, visitor],
    );
  } else {
    await query('delete from gallery_favorites where photo_id=$1 and gallery_id=$2 and visitor=$3', [photoId, galleryId, visitor]);
  }
}

export const logGalleryEvent = (galleryId: number, kind: 'view' | 'download' | 'download_all', photoId: number | null = null) =>
  query('insert into gallery_events (gallery_id, kind, photo_id) values ($1,$2,$3)', [galleryId, kind, photoId]).then(() => undefined, () => undefined);

// ── Access ───────────────────────────────────────────────────────────────────
// A gallery with a password hands out a signed cookie once the right password
// is entered. You (logged in to /admin) can always see every gallery.

const ACCESS_TTL_MS = 30 * 24 * 3600 * 1000;
export const VISITOR_COOKIE = 'gallery_visitor';
const accessCookie = (id: number) => `gallery_${id}`;

function hmac(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set — see README for setup.');
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

export async function checkGalleryPassword(g: Gallery, password: string): Promise<boolean> {
  if (!g.password_hash) return true;
  return bcrypt.compare(password, g.password_hash);
}

export function grantAccess(cookies: AstroCookies, g: Gallery): void {
  const expires = String(Date.now() + ACCESS_TTL_MS);
  // Tie the cookie to the current password so changing it locks old visitors out.
  const value = `${expires}.${hmac(`${g.id}:${expires}:${g.password_hash}`)}`;
  cookies.set(accessCookie(g.id), value, { httpOnly: true, sameSite: 'lax', secure: import.meta.env.PROD, path: '/', maxAge: ACCESS_TTL_MS / 1000 });
}

export function isAdmin(cookies: AstroCookies): boolean {
  return verifySessionToken(cookies.get(ADMIN_COOKIE_NAME)?.value);
}

export function isExpired(g: Gallery): boolean {
  return Boolean(g.expires_at && new Date(g.expires_at).getTime() < Date.now());
}

/** 'ok' | 'password' (needs the password) | 'closed' (draft, archived or expired). */
export function galleryAccess(cookies: AstroCookies, g: Gallery): 'ok' | 'password' | 'closed' {
  if (isAdmin(cookies)) return 'ok';
  if (g.status !== 'live' || isExpired(g)) return 'closed';
  if (!g.password_hash) return 'ok';
  const raw = cookies.get(accessCookie(g.id))?.value || '';
  const [expires, sig] = raw.split('.');
  if (!expires || !sig || Number(expires) < Date.now()) return 'password';
  const good = hmac(`${g.id}:${expires}:${g.password_hash}`);
  return good.length === sig.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig)) ? 'ok' : 'password';
}

/** An anonymous id per browser, so each client keeps their own favorites. */
export function visitorId(cookies: AstroCookies): string {
  let v = cookies.get(VISITOR_COOKIE)?.value;
  if (!v || !/^[\w-]{10,40}$/.test(v)) {
    v = crypto.randomBytes(12).toString('base64url');
    cookies.set(VISITOR_COOKIE, v, { httpOnly: true, sameSite: 'lax', secure: import.meta.env.PROD, path: '/', maxAge: 365 * 24 * 3600 });
  }
  return v;
}

export function formatBytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} MB`;
  return n > 0 ? `${Math.max(1, Math.round(n / 1e3))} KB` : '0 KB';
}
