import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';

// Site de ADM: build próprio (admin/dist), independente do app do jogo. Usa o node_modules da raiz.
const raiz = fileURLToPath(new URL('..', import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [preact()],
  server: { fs: { allow: [raiz] } },
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
});
