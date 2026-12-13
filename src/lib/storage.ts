// Private file storage for client galleries and shop downloads.
//
// Production: a Cloudflare R2 bucket (S3-compatible), reached with short-lived
// signed links so nothing in the bucket is ever public. Needs R2_ACCOUNT_ID,
// R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET (see README).
//
// Local dev without those set: files go to ./.local-storage and are served by
// /api/dev-storage, so the whole flow can be tried without a Cloudflare account.
import crypto from 'node:crypto';
import { AwsClient } from 'aws4fetch';

const r2 = () => {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null;
  return {
    client: new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto' }),
    base: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
  };
};

export function storageConfigured(): boolean {
  return Boolean(r2()) || import.meta.env.DEV;
}

function devSign(method: string, key: string, expires: number): string {
  const secret = process.env.SESSION_SECRET || 'dev';
  return crypto.createHmac('sha256', secret).update(`${method}:${key}:${expires}`).digest('hex');
}

export function verifyDevSignature(method: string, key: string, expires: number, sig: string): boolean {
  if (!import.meta.env.DEV || !Number.isFinite(expires) || Date.now() / 1000 > expires) return false;
  const good = devSign(method, key, expires);
  return good.length === sig.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig));
}

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/');

/**
 * A signed link for one object.
 * - GET links are made with a time rounded down to the hour, so the same photo
 *   keeps the same link for a while and the browser can cache it.
 * - `download` makes the browser save the file under that name.
 */
async function signedUrl(method: 'GET' | 'PUT', key: string, opts: { seconds: number; download?: string; contentType?: string }): Promise<string> {
  const now = Date.now();
  const start = method === 'GET' ? Math.floor(now / 3_600_000) * 3_600_000 : now;
  const remaining = opts.seconds + Math.round((now - start) / 1000);
  const cfg = r2();
  if (!cfg) {
    if (!import.meta.env.DEV) throw new Error('R2 storage is not configured — see README (R2_* variables).');
    const expires = Math.floor(start / 1000) + remaining;
    const q = new URLSearchParams({ key, expires: String(expires), sig: devSign(method, key, expires) });
    if (opts.download) q.set('download', opts.download);
    return `/api/dev-storage?${q}`;
  }
  const url = new URL(`${cfg.base}/${encodeKey(key)}`);
  url.searchParams.set('X-Amz-Expires', String(remaining));
  if (opts.download) {
    url.searchParams.set('response-content-disposition', `attachment; filename="${opts.download.replace(/["\\\r\n]/g, '')}"`);
  }
  const datetime = new Date(start).toISOString().replace(/[:-]|\.\d{3}/g, '');
  const signed = await cfg.client.sign(new Request(url, { method }), { aws: { signQuery: true, datetime } });
  return signed.url;
}

export const viewUrl = (key: string, seconds = 6 * 3600) => signedUrl('GET', key, { seconds });
export const downloadUrl = (key: string, filename: string, seconds = 3600) => signedUrl('GET', key, { seconds, download: filename });
export const uploadUrl = (key: string, seconds = 3600) => signedUrl('PUT', key, { seconds });

export async function deleteObject(key: string): Promise<void> {
  if (!key) return;
  const cfg = r2();
  if (!cfg) {
    if (import.meta.env.DEV) {
      const { rm } = await import('node:fs/promises');
      await rm(devPath(key), { force: true });
    }
    return;
  }
  await cfg.client.fetch(`${cfg.base}/${encodeKey(key)}`, { method: 'DELETE' });
}

export function devPath(key: string): string {
  const safe = key.replace(/\.\.+/g, '.').replace(/^\/+/, '');
  return `${process.cwd()}/.local-storage/${safe}`;
}

/** A random, unguessable folder-safe id. */
export const randomId = (bytes = 12) => crypto.randomBytes(bytes).toString('base64url');
