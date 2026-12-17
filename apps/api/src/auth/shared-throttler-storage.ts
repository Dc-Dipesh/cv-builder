import { ThrottlerStorageService } from '@nestjs/throttler';
import type { PrismaService } from '../database/prisma.service.js';

/** Sign-in attempts and password changes per minute. */
export const ATTEMPTS_PER_MINUTE = 10;

/**
 * Counts strict limits in the database. Several copies of the API can run at once, and each would
 * otherwise allow its own number of password guesses. The general limit only stops floods: it stays
 * in memory, as an exact count is not worth a query on every request.
 */
export class SharedThrottlerStorage extends ThrottlerStorageService {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  override async increment(
    ...[key, ttl, limit, blockDuration, name]: Parameters<ThrottlerStorageService['increment']>
  ): ReturnType<ThrottlerStorageService['increment']> {
    if (limit > ATTEMPTS_PER_MINUTE) return super.increment(key, ttl, limit, blockDuration, name);

    const [window] = await this.prisma.$queryRaw<{ hits: number; seconds: number }[]>`
      INSERT INTO rate_limits AS current (key, hits, resets_at)
      VALUES (${key}, 1, now() + ${ttl}::int * interval '1 millisecond')
      ON CONFLICT (key) DO UPDATE SET
        hits = CASE WHEN current.resets_at <= now() THEN 1 ELSE current.hits + 1 END,
        resets_at = CASE WHEN current.resets_at <= now() THEN excluded.resets_at
                         ELSE current.resets_at END
      RETURNING hits, ceil(extract(epoch FROM resets_at - now()))::int AS seconds`;
    const { hits = 1, seconds = 0 } = window ?? {};
    if (hits === 1) await this.forgetExpired();
    const isBlocked = hits > limit;
    return {
      totalHits: hits,
      timeToExpire: seconds,
      isBlocked,
      timeToBlockExpire: isBlocked ? seconds : 0,
    };
  }

  /** Keeps the table as small as the number of people who signed in during the last minute. */
  private async forgetExpired(): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM rate_limits WHERE key IN (
        SELECT key FROM rate_limits WHERE resets_at <= now() FOR UPDATE SKIP LOCKED
      )`;
  }
}
