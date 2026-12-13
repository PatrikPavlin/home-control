import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' makes every file path relative, so the built app works from
// Home Assistant's /local/home-control/ folder (and anywhere else).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 900,
    // Read by the loader in index.html (see scripts/no-cache-loader.mjs).
    manifest: 'asset-manifest.json',
  },
});
