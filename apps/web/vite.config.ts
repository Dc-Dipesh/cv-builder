import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/** The security headers of the real site, so the end-to-end tests run under the same rules. */
function siteHeaders(): Record<string, string> {
  const { headers } = JSON.parse(readFileSync(path('../../vercel.json'), 'utf8')) as {
    headers: { headers: { key: string; value: string }[] }[];
  };
  return Object.fromEntries((headers[0]?.headers ?? []).map(({ key, value }) => [key, value]));
}

export default defineConfig({
  // The whole monorepo shares the .env at its root. Only VITE_* values reach the browser.
  envDir: path('../..'),
  plugins: [tanstackRouter({ target: 'react' }), react(), tailwindcss()],
  resolve: {
    alias: {
      '@europass/shared': path('../../packages/shared/src/index.ts'),
      '@': path('./src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:4000' },
  },
  preview: {
    port: 4173,
    strictPort: true,
    headers: siteHeaders(),
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:4000' },
  },
  // Two things are big and load only when a CV is opened: the PDF engine and its fonts.
  build: { chunkSizeWarningLimit: 1800 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['src/**/*.spec.{ts,tsx}', 'test/**/*.spec.{ts,tsx}'],
    testTimeout: 20_000,
  },
});
