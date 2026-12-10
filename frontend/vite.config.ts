/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080' },
  },
  build: { outDir: 'dist' },
  // Unit tests only; the Playwright journey in e2e/ runs with `npm run e2e`.
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
