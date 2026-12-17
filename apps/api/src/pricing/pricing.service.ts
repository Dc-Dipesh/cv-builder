import { Injectable } from '@nestjs/common';
import {
  DEFAULT_CURRENCY,
  formatMoney,
  type Pricing,
  type PricingHistoryItem,
  type UpdatePricingInput,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { type Db, PrismaService } from '../database/prisma.service.js';
import type { PricingSetting } from '../generated/prisma/client.js';

const toPricing = (row: PricingSetting): Pricing => ({
  id: row.id,
  amountMinor: row.amountMinor,
  currency: row.currency,
  effectiveFrom: row.effectiveFrom.toISOString(),
});

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The price in force now, or null before the first price is set. */
  async current(db: Db = this.prisma): Promise<Pricing | null> {
    const row = await db.pricingSetting.findFirst({
      orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }],
    });
    return row && toPricing(row);
  }

  async history(): Promise<PricingHistoryItem[]> {
    const rows = await this.prisma.pricingSetting.findMany({
      orderBy: [{ effectiveFrom: 'desc' }, { id: 'desc' }],
      take: 100,
      include: { createdBy: { select: { fullName: true } }, _count: { select: { charges: true } } },
    });
    return rows.map((row) => ({
      ...toPricing(row),
      note: row.note,
      changedBy: row.createdBy?.fullName ?? null,
      chargeCount: row._count.charges,
    }));
  }

  /** Adds a new price. Existing charges keep the price they were created with. */
  async update(actor: AuthUser, input: UpdatePricingInput, ip: string | null): Promise<Pricing> {
    return this.prisma.$transaction(async (tx) => {
      const previous = await this.current(tx);
      if (previous?.amountMinor === input.amountMinor) return previous;

      const row = await tx.pricingSetting.create({
        data: {
          amountMinor: input.amountMinor,
          currency: DEFAULT_CURRENCY,
          note: input.note || null,
          createdById: actor.id,
        },
      });
      const from = previous ? formatMoney(previous.amountMinor, previous.currency) : 'no price';
      await this.audit.record(
        {
          action: 'pricing.updated',
          actorId: actor.id,
          entity: { type: 'PricingSetting', id: row.id },
          summary: `Price per CV changed from ${from} to ${formatMoney(row.amountMinor, row.currency)}`,
          metadata: {
            fromMinor: previous?.amountMinor ?? null,
            toMinor: row.amountMinor,
          },
          ip,
        },
        tx,
      );
      return toPricing(row);
    });
  }
}
