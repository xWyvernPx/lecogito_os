// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'url';
import path from 'path';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// https://astro.build/config
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'https://cogito.wyvernp.id.vn',
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.includes('/app/'),
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
        '@lib': path.join(rootDir, 'lib'),
        '@components': path.join(rootDir, 'components'),
        '@services': path.join(rootDir, 'services'),
        '@types_': path.join(rootDir, 'types'),
      },
    },
    ssr: {
      external: [],
      noExternal: ['axios'],
    },
  },
});