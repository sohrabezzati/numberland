import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import path from 'node:path';

/** Standalone admin app → dist-admin/ (served only by the admin listener on ADMIN_PORT). */
export default defineConfig({
  root: path.resolve(__dirname, 'admin'),
  publicDir: path.resolve(__dirname, 'admin/public'),
  plugins: [preact()],
  build: {
    outDir: path.resolve(__dirname, 'dist-admin'),
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
});
