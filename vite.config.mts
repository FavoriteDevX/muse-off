import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // public/ belongs to the separate Muse Off app, so Vite must not serve or copy it.
  publicDir: false,
  // The map shapes alone are about 750 kB and are needed for the first paint.
  build: { chunkSizeWarningLimit: 1200 },
});
