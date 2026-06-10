import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://mattandjill.wedding',
  output: 'static',
  adapter: vercel(),
  trailingSlash: 'ignore',
  build: {
    assets: 'assets',
  },
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
  },
});
