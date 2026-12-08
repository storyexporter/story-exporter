import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'src/popup',
  publicDir: resolve(import.meta.dirname, 'public'),
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    target: 'chrome120',
    modulePreload: false,
    minify: false,
    rollupOptions: { input: resolve(import.meta.dirname, 'src/popup/popup.html') },
  },
  base: './',
  test: {
    root: import.meta.dirname,
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'https://ooc.ai/' } },
    globals: true,
    include: ['tests/**/*.test.ts'],
  },
});
