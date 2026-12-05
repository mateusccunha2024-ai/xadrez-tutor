import { defineConfig } from 'vite';

// base relativo: o mesmo build serve no GitHub Pages e dentro do APK (Capacitor).
export default defineConfig({
  base: './',
  build: { target: 'es2020' },
  test: { environment: 'node' },
} as any);
