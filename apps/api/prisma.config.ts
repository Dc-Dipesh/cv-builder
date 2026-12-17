import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: ['.env', '../../.env'], quiet: true });

// Neon's direct address is the pooled one without "-pooler". Deriving it, instead of reading a second
// variable, keeps migrations on the same branch as the app after "neon checkout".
const databaseUrl = (process.env.DATABASE_URL ?? '').replace(/-pooler(?=\.[^@/]+\.neon\.tech)/, '');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Migrations need a direct connection; a transaction pooler cannot run them.
    // "prisma generate" needs no database, so a missing URL is not an error here.
    url: process.env.DIRECT_DATABASE_URL || databaseUrl,
  },
});
