import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base relativo: o mesmo build serve no GitHub Pages e dentro do APK (Capacitor).
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { target: 'es2020' },
  test: { environment: 'node', exclude: ['**/node_modules/**', 'server/**', 'android/**'] },
} as any);
