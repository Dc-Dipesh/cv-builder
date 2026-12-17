import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  WEB_ORIGINS: 'https://cv.example.com/, http://localhost:5173',
};

describe('parseEnv', () => {
  it('applies defaults and normalises origins', () => {
    expect(parseEnv(valid)).toMatchObject({
      PORT: 4000,
      COOKIE_SAME_SITE: 'lax',
      SWAGGER_ENABLED: false,
      WEB_ORIGINS: ['https://cv.example.com', 'http://localhost:5173'],
    });
  });

  it('names every problem at once', () => {
    expect(() => parseEnv({ JWT_ACCESS_SECRET: 'short', WEB_ORIGINS: 'not-a-url' })).toThrow(
      /DATABASE_URL[\s\S]*JWT_ACCESS_SECRET[\s\S]*WEB_ORIGINS/,
    );
  });

  it('knows its own addresses on Vercel, unless others are given', () => {
    const vercel = {
      ...valid,
      WEB_ORIGINS: '',
      VERCEL_PROJECT_PRODUCTION_URL: 'cv.example.com',
      VERCEL_URL: 'cv-abc123.vercel.app',
    };
    expect(parseEnv(vercel).WEB_ORIGINS).toEqual([
      'https://cv.example.com',
      'https://cv-abc123.vercel.app',
    ]);
    expect(parseEnv({ ...vercel, WEB_ORIGINS: 'https://other.example.com' }).WEB_ORIGINS).toEqual([
      'https://other.example.com',
    ]);
  });

  it('needs bucket credentials for S3 storage', () => {
    expect(() => parseEnv({ ...valid, STORAGE_DRIVER: 's3', S3_BUCKET: 'photos' })).toThrow(
      /S3_REGION[\s\S]*S3_ACCESS_KEY_ID/,
    );
  });

  it('rejects an unknown time zone', () => {
    expect(() => parseEnv({ ...valid, REPORT_TIMEZONE: 'Nepal/Nowhere' })).toThrow(/REPORT_TIMEZONE/);
  });
});
