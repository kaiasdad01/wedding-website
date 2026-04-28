import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://mattandjill.wedding',
  trailingSlash: 'ignore',
  build: {
    assets: 'assets',
  },
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
  },
});
