// Settings shared by the API server started for the tests and the tests themselves.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
config({ path: join(root, '.env'), quiet: true });

export const API_PORT = 4100;
export const WEB_PORT = 4174;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

export const ADMIN = { email: 'admin@e2e.test', password: 'E2e-Admin-Passw0rd', name: 'Test Admin' };

/** Its own database next to the one for the API tests, so both suites can run at any time. */
function databaseUrl() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? '');
  if (!url.pathname.endsWith('_test')) {
    throw new Error('Set TEST_DATABASE_URL to a database whose name ends in _test');
  }
  url.pathname = url.pathname.replace(/_test$/, '_e2e_test');
  return url.href;
}

export function apiEnvironment() {
  const url = databaseUrl();
  return {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(API_PORT),
    DATABASE_URL: url,
    DIRECT_DATABASE_URL: url,
    JWT_ACCESS_SECRET: 'end-to-end-test-secret-end-to-end-test-secret',
    COOKIE_SAME_SITE: 'lax',
    WEB_ORIGINS: WEB_URL,
    TRUST_PROXY_HOPS: '1',
    RATE_LIMIT_PER_MINUTE: '10000',
    REPORT_TIMEZONE: 'Asia/Kathmandu',
    STORAGE_DRIVER: 'local',
    STORAGE_LOCAL_DIR: mkdtempSync(join(tmpdir(), 'cv-e2e-')),
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    ADMIN_NAME: ADMIN.name,
    INITIAL_CV_PRICE: '1000',
  };
}
