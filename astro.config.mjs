// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://planos-academy.vercel.app',
  output: 'static',
  devToolbar: { enabled: false },
  // Sem scripts inline: a CSP permite só scripts da própria origem.
  vite: { build: { assetsInlineLimit: 0 } },
  adapter: vercel(),
  redirects: {
    '/paraempresas': '/',
    '/jl': '/jornada-do-lider',
    '/sobre': '/#sobre',
  },
});
