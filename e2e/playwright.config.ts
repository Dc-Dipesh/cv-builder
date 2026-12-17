import { defineConfig } from '@playwright/test';
import { API_PORT, WEB_PORT, WEB_URL } from './environment.mjs';

/** Runs the production builds of both apps. `npm run test:e2e` expects `npm run build` first. */
export default defineConfig({
  testDir: '.',
  outputDir: '../.local/e2e-results',
  // The tests are one story told in order, on one database.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: WEB_URL,
    actionTimeout: 15_000,
    // Uses the installed Chrome, so nothing has to be downloaded.
    channel: 'chrome',
    viewport: { width: 1366, height: 850 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      cwd: '..',
      url: `http://localhost:${API_PORT}/api/health`,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command: `npx vite preview --port ${WEB_PORT}`,
      cwd: '../apps/web',
      url: WEB_URL,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
    },
  ],
});
