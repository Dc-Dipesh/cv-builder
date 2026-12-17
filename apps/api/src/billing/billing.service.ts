import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminUserBilling,
  type Balance,
  chargeStatus,
  DEFAULT_CURRENCY,
  ERROR_CODES,
  formatMoney,
  type ListBalancesQuery,
  type ListTransactionsQuery,
  type OpenCharge,
  type Paginated,
  type PaymentMethod,
  type Transaction,
  type UserBalanceRow,
  type UserBillingSummary,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import { ApiException } from '../common/api.exception.js';
import { type AccountTotalsRow, accountTotals } from '../database/account-totals.js';
import { type Db, PrismaService } from '../database/prisma.service.js';
import { containsPattern, toNumber, whereAll } from '../database/sql.js';
import { type CvCharge, type Payment, Prisma } from '../generated/prisma/client.js';
import { PricingService } from '../pricing/pricing.service.js';
import { type Allocation, allocateInOrder, AllocationError, planPayment } from './allocation.js';

interface TransactionRow {
  id: string;
  type: 'CHARGE' | 'PAYMENT';
  occurred_at: Date;
  amount_minor: number;
  currency: string;
  applied_minor: number;
  cv_id: string | null;
  cv_title: string | null;
  method: PaymentMethod | null;
  reference_number: string | null;
  received_on: string | null;
}

/**
 * The only place that creates charges or allocates money. Every write happens inside a transaction
 * that first calls lockAccount, so operations on one user's money run one at a time.
 */
@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly audit: AuditService,
  ) {}

  /** Must be the first statement of any transaction that reads or moves a user's money. */
  async lockAccount(userId: string, tx: Db): Promise<void> {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
  }

  /**
   * Charges a CV for its first download at today's price and pays it from any unapplied credit.
   * The caller holds the account lock and has checked that the CV has no charge yet; the unique
   * index on cv_charges.cv_id is the final guarantee.
   */
  async chargeFirstDownload(
    cv: { id: string; userId: string; title: string },
    downloadId: string,
    ip: string | null,
    tx: Db,
  ): Promise<CvCharge> {
    const price = await this.pricing.current(tx);
    if (!price) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        ERROR_CODES.PRICING_NOT_CONFIGURED,
        'No price has been set yet. Contact your administrator.',
      );
    }
    const charge = await tx.cvCharge.create({
      data: {
        cvId: cv.id,
        userId: cv.userId,
        downloadId,
        pricingSettingId: price.id,
        amountMinor: price.amountMinor,
        currency: price.currency,
        cvTitle: cv.title,
      },
    });
    await this.audit.record(
      {
        action: 'billing.charged',
        actorId: cv.userId,
        entity: { type: 'CvCharge', id: charge.id },
        summary: `${formatMoney(charge.amountMinor, charge.currency)} charged for “${cv.title}”`,
        metadata: { cvId: cv.id, amountMinor: charge.amountMinor },
        ip,
      },
      tx,
    );
    await this.payFromCredit(charge, tx);
    return charge;
  }

  /** Allocates a newly recorded payment. Returns how much of it was used. */
  async allocatePayment(
    payment: Payment,
    chosen: { chargeId: string; amountMinor: number }[] | undefined,
    tx: Db,
  ): Promise<number> {
    const open = await this.openCharges(payment.userId, tx);
    let plan: Allocation[];
    try {
      plan = planPayment(
        payment.amountMinor,
        open,
        chosen?.map(({ chargeId, amountMinor }) => ({ id: chargeId, amountMinor })),
      );
    } catch (error) {
      if (!(error instanceof AllocationError)) throw error;
      throw new ApiException(HttpStatus.CONFLICT, ERROR_CODES.INVALID_ALLOCATION, error.message);
    }
    for (const { id: chargeId, amountMinor } of plan) {
      await this.allocate(payment.id, chargeId, amountMinor, tx);
    }
    return plan.reduce((sum, { amountMinor }) => sum + amountMinor, 0);
  }

  async balance(userId: string, db: Db = this.prisma): Promise<Balance> {
    const [charges, payments] = await Promise.all([
      db.cvCharge.aggregate({
        where: { userId },
        _count: true,
        _sum: { amountMinor: true, paidMinor: true },
      }),
      db.payment.aggregate({
        where: { userId },
        _sum: { amountMinor: true, allocatedMinor: true },
      }),
    ]);
    const charged = charges._sum.amountMinor ?? 0;
    const paid = payments._sum.amountMinor ?? 0;
    return {
      currency: DEFAULT_CURRENCY,
      chargeCount: charges._count,
      totalChargedMinor: charged,
      totalPaidMinor: paid,
      outstandingMinor: charged - (charges._sum.paidMinor ?? 0),
      unappliedCreditMinor: paid - (payments._sum.allocatedMinor ?? 0),
    };
  }

  async summary(userId: string): Promise<UserBillingSummary> {
    const [balance, price, totalCvs, downloadedCvs] = await Promise.all([
      this.balance(userId),
      this.pricing.current(),
      this.prisma.cv.count({ where: { userId } }),
      this.prisma.cv.count({ where: { userId, firstDownloadedAt: { not: null } } }),
    ]);
    return {
      ...balance,
      currentPriceMinor: price?.amountMinor ?? null,
      totalCvs,
      downloadedCvs,
    };
  }

  async adminUserBilling(userId: string): Promise<AdminUserBilling> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, isActive: true },
    });
    if (!user) throw ApiException.notFound('User');
    const [summary, openCharges] = await Promise.all([
      this.summary(userId),
      this.openCharges(userId, this.prisma),
    ]);
    return { ...summary, user, openCharges };
  }

  /** Charges and payments as one history, newest first. */
  async transactions(
    userId: string,
    query: ListTransactionsQuery,
  ): Promise<Paginated<Transaction>> {
    const charges = Prisma.sql`
      SELECT id, 'CHARGE' AS type, created_at AS occurred_at, amount_minor, currency,
             paid_minor AS applied_minor, cv_id, cv_title, NULL::text AS method,
             NULL::text AS reference_number, NULL::text AS received_on
      FROM cv_charges WHERE user_id = ${userId}::uuid`;
    const payments = Prisma.sql`
      SELECT id, 'PAYMENT' AS type, created_at AS occurred_at, amount_minor, currency,
             allocated_minor AS applied_minor, NULL::uuid AS cv_id, NULL::text AS cv_title,
             method::text, reference_number, to_char(received_on, 'YYYY-MM-DD') AS received_on
      FROM payments WHERE user_id = ${userId}::uuid`;
    const sources = { CHARGE: [charges], PAYMENT: [payments], ALL: [charges, payments] };
    const history = Prisma.join(sources[query.type ?? 'ALL'], ' UNION ALL ');

    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<TransactionRow[]>`
        SELECT * FROM (${history}) AS history
        ORDER BY occurred_at DESC, id DESC
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total FROM (${history}) AS history`,
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        type: row.type,
        occurredAt: row.occurred_at.toISOString(),
        amountMinor: row.amount_minor,
        currency: row.currency,
        appliedMinor: row.applied_minor,
        chargeStatus:
          row.type === 'CHARGE' ? chargeStatus(row.amount_minor, row.applied_minor) : null,
        cvId: row.cv_id,
        cvTitle: row.cv_title,
        paymentMethod: row.method,
        referenceNumber: row.reference_number,
        receivedOn: row.received_on,
      })),
      total: toNumber(count?.total),
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Balances of everyone who can owe money, largest debt first. */
  async balances(query: ListBalancesQuery): Promise<Paginated<UserBalanceRow>> {
    const conditions = [
      Prisma.sql`(r.name = 'USER' OR c.user_id IS NOT NULL OR p.user_id IS NOT NULL)`,
    ];
    if (query.search) {
      const pattern = containsPattern(query.search);
      conditions.push(Prisma.sql`(u.full_name ILIKE ${pattern} OR u.email ILIKE ${pattern})`);
    }
    if (query.filter === 'outstanding') {
      conditions.push(Prisma.sql`${accountTotals.outstanding} > 0`);
    } else if (query.filter === 'credit') {
      conditions.push(Prisma.sql`${accountTotals.credit} > 0`);
    } else if (query.filter === 'settled') {
      conditions.push(
        Prisma.sql`c.user_id IS NOT NULL AND ${accountTotals.outstanding} = 0`,
      );
    }
    const where = whereAll(conditions);
    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<AccountTotalsRow[]>`
        SELECT ${accountTotals.columns} ${accountTotals.from} ${where}
        ORDER BY ${accountTotals.outstanding} DESC, u.full_name, u.id
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total ${accountTotals.from} ${where}`,
    ]);
    return {
      items: rows.map((row) => ({
        userId: row.id,
        fullName: row.full_name,
        email: row.email,
        isActive: row.is_active,
        currency: DEFAULT_CURRENCY,
        chargeCount: toNumber(row.charge_count),
        totalChargedMinor: toNumber(row.charged),
        totalPaidMinor: toNumber(row.paid),
        outstandingMinor: toNumber(row.outstanding),
        unappliedCreditMinor: toNumber(row.credit),
        lastPaymentOn: row.last_payment_on,
      })),
      total: toNumber(count?.total),
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  private async openCharges(userId: string, db: Db): Promise<OpenCharge[]> {
    const charges = await db.cvCharge.findMany({
      where: { userId, paidMinor: { lt: this.prisma.cvCharge.fields.amountMinor } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return charges.map((charge) => ({
      id: charge.id,
      cvId: charge.cvId,
      cvTitle: charge.cvTitle,
      amountMinor: charge.amountMinor,
      paidMinor: charge.paidMinor,
      remainingMinor: charge.amountMinor - charge.paidMinor,
      currency: charge.currency,
      createdAt: charge.createdAt.toISOString(),
    }));
  }

  private async payFromCredit(charge: CvCharge, tx: Db): Promise<void> {
    if (charge.amountMinor === 0) return;
    const payments = await tx.payment.findMany({
      where: {
        userId: charge.userId,
        allocatedMinor: { lt: this.prisma.payment.fields.amountMinor },
      },
      orderBy: [{ receivedOn: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    const credit = payments.map((payment) => ({
      id: payment.id,
      remainingMinor: payment.amountMinor - payment.allocatedMinor,
    }));
    for (const { id: paymentId, amountMinor } of allocateInOrder(charge.amountMinor, credit)) {
      await this.allocate(paymentId, charge.id, amountMinor, tx);
    }
  }

  /** The running totals move with the allocation. CHECK constraints stop either going over. */
  private async allocate(
    paymentId: string,
    chargeId: string,
    amountMinor: number,
    tx: Db,
  ): Promise<void> {
    await tx.paymentAllocation.create({ data: { paymentId, chargeId, amountMinor } });
    await tx.cvCharge.update({
      where: { id: chargeId },
      data: { paidMinor: { increment: amountMinor } },
    });
    await tx.payment.update({
      where: { id: paymentId },
      data: { allocatedMinor: { increment: amountMinor } },
    });
  }
}
