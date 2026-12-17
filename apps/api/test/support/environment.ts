import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { testDatabaseUrl } from './test-database.js';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: testDatabaseUrl(),
  JWT_ACCESS_SECRET: 'integration-test-secret-integration-test-secret',
  JWT_ACCESS_TTL_SECONDS: '900',
  COOKIE_SAME_SITE: 'lax',
  WEB_ORIGINS: 'http://localhost:5173',
  TRUST_PROXY_HOPS: '1',
  RATE_LIMIT_PER_MINUTE: '100000',
  REPORT_TIMEZONE: 'Asia/Kathmandu',
  SWAGGER_ENABLED: 'true',
  STORAGE_DRIVER: 'local',
  STORAGE_LOCAL_DIR: mkdtempSync(join(tmpdir(), 'europass-test-')),
});
