// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://planos-academy.vercel.app',
  output: 'static',
  devToolbar: { enabled: false },
  adapter: vercel(),
  redirects: {
    '/paraempresas': '/',
    '/jl': '/jornada-do-lider',
    '/sobre': '/#sobre',
  },
});
