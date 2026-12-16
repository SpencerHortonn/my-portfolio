import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import vercel from '@astrojs/vercel/serverless';

export default defineConfig({
  integrations: [tailwind()],
  site: 'https://www.spencerlane.co',
  output: 'server',
  // Portfolio pages are pre-built; start fetching one as soon as a link is hovered or tapped.
  // Renamed albums keep their old links working.
  redirects: { '/photo/sports/squadrons': '/photo/sports/laketown-squadron', '/work-with-me': '/about#contact', '/video/chick-fil-a': '/video' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  adapter: vercel(),
});
