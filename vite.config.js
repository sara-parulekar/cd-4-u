import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built site works from any folder
  // (GitHub Pages project URLs, Netlify, Vercel, or just opening dist/ on a server).
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 }, // three.js alone is ~600 KB
});
