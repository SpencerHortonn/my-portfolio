// Everything the public site shows comes from the top-level `content/` folder:
//   content/photos/<category>/*.jpg   → that category's photo gallery
//   content/videos.json               → video embeds (YouTube, Vimeo or a direct file)
//   content/testimonials.json         → the Testimonials page
//   content/site.json                 → name, contact, socials, about text, tab order
// See README → "Adding new work".
import type { ImageMetadata } from 'astro';
import site from '../../content/site.json';
import videosJson from '../../content/videos.json';
import testimonialsJson from '../../content/testimonials.json';

export type Category = { slug: string; title: string; intro?: string };

export type Photo = {
  src: ImageMetadata;
  /** path relative to content/photos, e.g. "sports/01-texas-legends/DSC01541.jpg" */
  path: string;
  /** sub-folder inside the category ("01-texas-legends"), or "" for loose photos */
  album: string;
  alt: string;
};

export type Album = { slug: string; title: string; photos: Photo[] };

export type Video = {
  /** project/album this video belongs to, e.g. "ONNO" or "Matador" (matches a photo folder of the same name) */
  album?: string;
  title: string;
  category: string;
  client?: string;
  description?: string;
  youtube?: string;
  vimeo?: string;
  video?: string;
  poster?: string;
  /** true for 9:16 phone-format videos (UGC, reels) */
  vertical?: boolean;
};

export type Testimonial = { quote: string; name: string; company?: string; photo?: string };

export const SITE = site;

// Vite picks up new files in these folders automatically (restart not needed in
// dev; a fresh build/deploy picks them up in production).
const photoModules = import.meta.glob<{ default: ImageMetadata }>(
  '/content/photos/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true },
);

function altFromFilename(file: string): string {
  const base = file.replace(/\.[^.]+$/, '');
  // "03-tyler-legacy-vs-lindale" → "Tyler legacy vs lindale"; camera names → ""
  const words = base.replace(/^\d+[-_ ]*/, '').replace(/[-_]+/g, ' ').trim();
  if (!words || /^cover$/i.test(words) || /^(dsc|img|dji|gopr|_mg|mvi)\s?\d+$/i.test(words)) return '';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const allPhotos: Photo[] = Object.entries(photoModules)
  .map(([key, mod]) => {
    const path = key.replace('/content/photos/', '');
    const parts = path.split('/');
    const file = parts[parts.length - 1];
    const album = parts.length > 2 ? parts[1] : '';
    return { src: mod.default, path, album, alt: altFromFilename(file) };
  })
  .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));

export function photosFor(slug: string): Photo[] {
  return allPhotos.filter((p) => p.path.split('/')[0] === slug);
}

export function photoByPath(path: string | undefined): Photo | undefined {
  return path ? allPhotos.find((p) => p.path === path) : undefined;
}

/** "02-monterey-hostel" → "Monterey Hostel" */
export function folderTitle(folder: string): string {
  return titleCase(folder.replace(/^\d+[-_ ]*/, ''));
}

/** A category's photos grouped by sub-folder (loose photos first, untitled). */
export function albumsFor(slug: string): Album[] {
  const albums = new Map<string, Photo[]>();
  for (const p of photosFor(slug)) {
    if (!albums.has(p.album)) albums.set(p.album, []);
    albums.get(p.album)!.push(p);
  }
  return [...albums.entries()]
    .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, undefined, { numeric: true })))
    .map(([album, photos]) => ({ slug: album, title: album ? folderTitle(album) : '', photos }));
}

const videos = videosJson as Video[];
export function videosFor(slug: string): Video[] {
  return videos.filter((v) => v.category === slug);
}

export const TESTIMONIALS = testimonialsJson as Testimonial[];

const SMALL_WORDS = new Set(['vs', 'and', 'of', 'the', 'at', 'in', 'x', 'a', 'for', 'on']);
function titleCase(slug: string) {
  return slug
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Tabs in the order listed in site.json, plus any new photo folder not listed there yet. */
export const CATEGORIES: Category[] = (() => {
  const listed = site.categories as Category[];
  const known = new Set(listed.map((c) => c.slug));
  const extra = [...new Set(allPhotos.map((p) => p.path.split('/')[0]))]
    .filter((slug) => !known.has(slug))
    .map((slug) => ({ slug, title: titleCase(slug) }));
  return [...listed, ...extra];
})();

export function categoryBySlug(slug: string | undefined) {
  return CATEGORIES.find((c) => c.slug === slug);
}

/** A cover picked in site.json "covers": a photo path inside content/photos, or a /public image. */
export function pickedCover(key: string): { photo?: Photo; poster?: string } | undefined {
  const value = (site as { covers?: Record<string, string> }).covers?.[key];
  if (!value) return;
  if (value.startsWith('/') || value.startsWith('http')) return { poster: value };
  const photo = photoByPath(value);
  return photo ? { photo } : undefined;
}

/** Cover for a tab on the home page: site.json "covers", else first photo, else first poster. */
export function coverFor(slug: string): { photo?: Photo; poster?: string } {
  const picked = pickedCover(slug);
  if (picked) return picked;
  const photo = photosFor(slug)[0];
  if (photo) return { photo };
  const v = videosFor(slug).find((x) => x.poster || youtubeId(x.youtube));
  return { poster: v ? posterFor(v) : undefined };
}

export function youtubeId(url?: string): string | undefined {
  if (!url) return;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m?.[1];
}

export function vimeoId(url?: string): string | undefined {
  const m = url?.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m?.[1];
}

export function posterFor(v: Video): string | undefined {
  if (v.poster) return v.poster;
  const id = youtubeId(v.youtube);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined;
}

/**
 * A "collection" is one thing you can pick inside a tab: an album folder
 * (e.g. Sports → Texas Legends), the tab's films, or the tab's loose photos.
 */
export type Collection = {
  /** URL part: /sports/texas-legends */
  slug: string;
  title: string;
  photos: Photo[];
  videos: Video[];
  cover: { photo?: Photo; poster?: string };
  count: string;
};

function countLabel(photos: number, videos: number) {
  const parts = [];
  if (videos) parts.push(`${videos} film${videos > 1 ? 's' : ''}`);
  if (photos) parts.push(`${photos} photo${photos > 1 ? 's' : ''}`);
  return parts.join(' · ');
}

function slugify(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/** Photo projects in a photo tab: one per sub-folder, e.g. Sports → Texas Legends. */
export function collectionsFor(categorySlug: string): Collection[] {
  return albumsFor(categorySlug).map((a) => {
    const title = a.title || 'Photographs';
    const slug = slugify(title);
    const first = a.photos.find((p) => /(^|\/)(\d+[-_ ]*)?cover\.[^/]+$/i.test(p.path)) ?? a.photos[0];
    return {
      slug,
      title,
      photos: a.photos,
      videos: [],
      cover: pickedCover(`${categorySlug}/${slug}`) ?? { photo: first },
      count: countLabel(a.photos.length, 0),
    };
  });
}

/**
 * Film projects. section "ugc" = videos.json entries with "category": "ugc";
 * section "video" = every other entry. Entries with the same "album" share a page.
 */
export function filmProjects(section: 'video' | 'ugc'): Collection[] {
  const out: Collection[] = [];
  for (const v of videos.filter((x) => (section === 'ugc') === (x.category === 'ugc'))) {
    const title = v.album || v.title;
    const slug = slugify(title);
    let c = out.find((x) => x.slug === slug);
    if (!c) {
      c = { slug, title, photos: [], videos: [], cover: pickedCover(`${section}/${slug}`) ?? {}, count: '' };
      out.push(c);
    }
    c.videos.push(v);
    if (!c.cover.photo && !c.cover.poster) c.cover.poster = posterFor(v);
  }
  return out.map((c) => ({ ...c, count: countLabel(0, c.videos.length) }));
}
