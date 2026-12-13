// Width/height of a JPEG in /public (film posters), so covers keep their real shape.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cache = new Map<string, { width: number; height: number } | undefined>();

export function imageSize(publicPath: string | undefined) {
  if (!publicPath || !publicPath.startsWith('/')) return undefined;
  if (cache.has(publicPath)) return cache.get(publicPath);
  let result: { width: number; height: number } | undefined;
  try {
    const buf = readFileSync(join(process.cwd(), 'public', decodeURIComponent(publicPath)));
    let i = 2;
    while (i + 9 < buf.length && buf[i] === 0xff) {
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        result = { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        break;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  } catch {}
  cache.set(publicPath, result);
  return result;
}
