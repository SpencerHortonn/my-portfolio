import type { APIRoute } from 'astro';
import { devPath, verifyDevSignature } from '../../lib/storage';

// Local stand-in for R2 while developing (only works in `astro dev`).
export const prerender = false;

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', png: 'image/png', zip: 'application/zip' };

function check(url: URL, method: string) {
  const key = url.searchParams.get('key') || '';
  const ok = verifyDevSignature(method, key, Number(url.searchParams.get('expires')), url.searchParams.get('sig') || '');
  return ok ? key : null;
}

export const GET: APIRoute = async ({ url }) => {
  if (!import.meta.env.DEV) return new Response('Not found', { status: 404 });
  const key = check(url, 'GET');
  if (!key) return new Response('Forbidden', { status: 403 });
  const { readFile } = await import('node:fs/promises');
  try {
    const body = await readFile(devPath(key));
    const ext = key.split('.').pop()?.toLowerCase() || '';
    const headers: Record<string, string> = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600', 'Access-Control-Allow-Origin': '*' };
    const dl = url.searchParams.get('download');
    if (dl) headers['Content-Disposition'] = `attachment; filename="${dl.replace(/["\\\r\n]/g, '')}"`;
    return new Response(body, { headers });
  } catch {
    return new Response('Not found', { status: 404 });
  }
};

export const PUT: APIRoute = async ({ url, request }) => {
  if (!import.meta.env.DEV) return new Response('Not found', { status: 404 });
  const key = check(url, 'PUT');
  if (!key) return new Response('Forbidden', { status: 403 });
  const { mkdir, writeFile } = await import('node:fs/promises');
  const path = devPath(key);
  await mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  await writeFile(path, Buffer.from(await request.arrayBuffer()));
  return new Response(null, { status: 200 });
};
