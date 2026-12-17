import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: ['.env', '../../.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Migrations need a direct connection; a transaction pooler cannot run them.
    // "prisma generate" needs no database, so a missing URL is not an error here.
    url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || '',
  },
});
