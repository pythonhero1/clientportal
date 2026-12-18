import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import site from './src/config/site.json' with { type: 'json' };

// Static Astro shell on Cloudflare Pages. The portal screens are React islands
// rendered in the browser; the NestJS API on Render serves all data.
export default defineConfig({
  site: site.origin,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react()],
  server: { port: 5173 },
  vite: {
    plugins: [tailwindcss()],
    // Existing code reads VITE_* variables; Astro exposes only PUBLIC_* by default.
    envPrefix: ['PUBLIC_', 'VITE_'],
    server: {
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
        '/socket.io': { target: 'http://localhost:3000', changeOrigin: true, ws: true },
      },
    },
  },
});
