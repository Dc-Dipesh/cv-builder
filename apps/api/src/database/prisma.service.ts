import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import { AppConfig } from '../config/config.module.js';
import { type Prisma, PrismaClient } from '../generated/prisma/client.js';

/** Accepted by anything that can run either on its own or inside a caller's transaction. */
export type Db = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: AppConfig) {
    const pool = new Pool({
      connectionString: config.env.DATABASE_URL,
      max: config.env.DATABASE_POOL_SIZE,
    });
    // Vercel pauses the API between requests. This closes idle connections first, so the next request
    // does not get one the database has dropped in the meantime. Elsewhere it does nothing.
    attachDatabasePool(pool);
    super({
      adapter: new PrismaPg(pool, { disposeExternalPool: true }),
      // Free-tier databases can take several seconds to wake up.
      transactionOptions: { maxWait: 10_000, timeout: 15_000 },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
