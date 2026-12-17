import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

/** apps/api/{src,dist}/config -> repository root */
const repositoryRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');

const flag = (fallback: boolean) =>
  z
    .enum(['true', 'false', ''])
    .optional()
    .transform((value) => (value ? value === 'true' : fallback));

const timeZone = z.string().refine((value) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }));
  } catch {
    return false;
  }
}, 'Must be an IANA time zone such as Asia/Kathmandu');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'Must be a postgresql:// URL'),
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
    JWT_ACCESS_SECRET: z.string().min(32, 'Use at least 32 characters'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    WEB_ORIGINS: z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim().replace(/\/+$/, ''))
          .filter(Boolean),
      )
      .pipe(z.array(z.url('Each origin must be a full URL')).min(1, 'Set at least one origin')),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(300),
    REPORT_TIMEZONE: timeZone.default('Asia/Kathmandu'),
    SWAGGER_ENABLED: flag(false),
    STORAGE_DRIVER: z.enum(['database', 'local', 's3']).default('database'),
    STORAGE_LOCAL_DIR: z
      .string()
      .default('.local/uploads')
      .transform((dir) => (isAbsolute(dir) ? dir : resolve(repositoryRoot, dir))),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().optional(),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
  })
  .superRefine((env, context) => {
    if (env.STORAGE_DRIVER !== 's3') return;
    for (const key of ['S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (!env[key]) {
        context.addIssue({ code: 'custom', path: [key], message: 'Required when STORAGE_DRIVER=s3' });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Loads .env files for local use. Real environment variables always win. */
export function loadEnvFiles(): void {
  loadDotenv({
    path: [resolve(repositoryRoot, 'apps/api/.env'), resolve(repositoryRoot, '.env')],
    quiet: true,
  });
}

/** On Vercel, the web app has the same addresses as the API, and Vercel tells us what they are. */
function ownVercelOrigins(source: NodeJS.ProcessEnv): string {
  return [source.VERCEL_PROJECT_PRODUCTION_URL, source.VERCEL_BRANCH_URL, source.VERCEL_URL]
    .filter(Boolean)
    .map((host) => `https://${host}`)
    .join(',');
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse({
    ...source,
    WEB_ORIGINS: source.WEB_ORIGINS || ownVercelOrigins(source),
  });
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
  );
  throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
}
