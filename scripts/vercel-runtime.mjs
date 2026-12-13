// The Astro 4 Vercel adapter only knows Node 18/20 and falls back to the retired
// nodejs18.x runtime for newer Node. After the build, point every function at the
// Node version the build itself ran on (set by "engines" in package.json).
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const runtime = `nodejs${process.versions.node.split('.')[0]}.x`;
const dir = '.vercel/output/functions';
if (existsSync(dir)) {
  for (const fn of readdirSync(dir)) {
    const file = join(dir, fn, '.vc-config.json');
    if (!existsSync(file)) continue;
    const cfg = JSON.parse(readFileSync(file, 'utf8'));
    cfg.runtime = runtime;
    writeFileSync(file, JSON.stringify(cfg, null, 2));
    console.log(`[vercel-runtime] ${fn} -> ${runtime}`);
  }
}
