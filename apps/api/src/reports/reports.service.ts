import { Injectable } from '@nestjs/common';
import {
  chargeStatus,
  DEFAULT_CURRENCY,
  type ExportQuery,
  type FinancialReport,
  minorToDecimalString,
  type MonthlyTotals,
  type OverviewReport,
  type Paginated,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
  type ReportRange,
  type UserReportRow,
  type UsersReportQuery,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { fromCalendarDate, startOfMonth, toCalendarDate, todayIn } from '../common/dates.js';
import { AppConfig } from '../config/config.module.js';
import { type AccountTotalsRow, accountTotals } from '../database/account-totals.js';
import { PrismaService } from '../database/prisma.service.js';
import { containsPattern, toNumber, whereAll } from '../database/sql.js';
import { Prisma } from '../generated/prisma/client.js';
import { toCsv } from './csv.js';

const SORTS: Record<UsersReportQuery['sort'], Prisma.Sql> = {
  charged: Prisma.sql`COALESCE(c.charged, 0) DESC`,
  outstanding: Prisma.sql`${accountTotals.outstanding} DESC`,
  downloads: Prisma.sql`COALESCE(v.downloaded_count, 0) DESC`,
  name: Prisma.sql`LOWER(u.full_name)`,
};

const isBillable = Prisma.sql`(r.name = 'USER' OR c.user_id IS NOT NULL OR p.user_id IS NOT NULL)`;

const toReportRow = (row: AccountTotalsRow): UserReportRow => ({
  userId: row.id,
  fullName: row.full_name,
  email: row.email,
  isActive: row.is_active,
  cvCount: toNumber(row.cv_count),
  downloadedCvCount: toNumber(row.downloaded_count),
  chargedMinor: toNumber(row.charged),
  paidMinor: toNumber(row.paid),
  outstandingMinor: toNumber(row.outstanding),
  unappliedCreditMinor: toNumber(row.credit),
  lastLoginAt: row.last_login_at?.toISOString() ?? null,
});

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  private get timeZone(): string {
    return this.config.env.REPORT_TIMEZONE;
  }

  async overview(): Promise<OverviewReport> {
    const today = todayIn(this.timeZone);
    const isUser = { role: { name: 'USER' } } as const;
    const [users, activeUsers, totalCvs, downloadedCvs, charges, payments, monthly, debtors] =
      await Promise.all([
        this.prisma.user.count({ where: isUser }),
        this.prisma.user.count({ where: { ...isUser, isActive: true } }),
        this.prisma.cv.count(),
        this.prisma.cv.count({ where: { firstDownloadedAt: { not: null } } }),
        this.prisma.cvCharge.aggregate({ _sum: { amountMinor: true, paidMinor: true } }),
        this.prisma.payment.aggregate({ _sum: { amountMinor: true, allocatedMinor: true } }),
        this.monthly({ from: startOfMonth(today, 11), to: today }),
        this.prisma.$queryRaw<AccountTotalsRow[]>`
          SELECT ${accountTotals.columns} ${accountTotals.from}
          WHERE ${accountTotals.outstanding} > 0
          ORDER BY ${accountTotals.outstanding} DESC, u.full_name
          LIMIT 5`,
      ]);
    const charged = charges._sum.amountMinor ?? 0;
    const paid = payments._sum.amountMinor ?? 0;
    return {
      currency: DEFAULT_CURRENCY,
      totalUsers: users,
      activeUsers,
      totalCvs,
      downloadedCvs,
      totalChargedMinor: charged,
      totalPaidMinor: paid,
      outstandingMinor: charged - (charges._sum.paidMinor ?? 0),
      unappliedCreditMinor: paid - (payments._sum.allocatedMinor ?? 0),
      collectedThisMonthMinor: monthly.at(-1)?.collectedMinor ?? 0,
      monthly,
      topBalances: debtors.map((row) => ({
        userId: row.id,
        fullName: row.full_name,
        outstandingMinor: toNumber(row.outstanding),
      })),
    };
  }

  async financial(range: ReportRange): Promise<FinancialReport> {
    const [monthly, methods] = await Promise.all([
      this.monthly(range),
      this.prisma.payment.groupBy({
        by: ['method'],
        where: { receivedOn: this.receivedWithin(range) },
        _sum: { amountMinor: true },
        _count: true,
      }),
    ]);
    const total = (key: Exclude<keyof MonthlyTotals, 'month'>) =>
      monthly.reduce((sum, month) => sum + month[key], 0);
    return {
      currency: DEFAULT_CURRENCY,
      from: range.from,
      to: range.to,
      chargedMinor: total('chargedMinor'),
      chargeCount: total('chargeCount'),
      collectedMinor: total('collectedMinor'),
      paymentCount: total('paymentCount'),
      byMethod: PAYMENT_METHODS.map((method) => {
        const found = methods.find((row) => row.method === method);
        return { method, amountMinor: found?._sum.amountMinor ?? 0, count: found?._count ?? 0 };
      }),
      monthly,
    };
  }

  async users(query: UsersReportQuery): Promise<Paginated<UserReportRow>> {
    const conditions = [isBillable];
    if (query.search) {
      const pattern = containsPattern(query.search);
      conditions.push(Prisma.sql`(u.full_name ILIKE ${pattern} OR u.email ILIKE ${pattern})`);
    }
    const where = whereAll(conditions);
    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<AccountTotalsRow[]>`
        SELECT ${accountTotals.columns} ${accountTotals.from} ${where}
        ORDER BY ${SORTS[query.sort]}, u.full_name, u.id
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total ${accountTotals.from} ${where}`,
    ]);
    return {
      items: rows.map(toReportRow),
      total: toNumber(count?.total),
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async export(
    actor: AuthUser,
    query: ExportQuery,
    ip: string | null,
  ): Promise<{ filename: string; content: string }> {
    const builders = {
      users: () => this.usersCsv(),
      charges: () => this.chargesCsv(query),
      payments: () => this.paymentsCsv(query),
      monthly: () => this.monthlyCsv(query),
    };
    const content = await builders[query.kind]();
    // Account totals are always as of now, so a date range would be misleading in that file's name.
    const period = query.kind === 'users' ? todayIn(this.timeZone) : `${query.from}_${query.to}`;
    await this.audit.record({
      action: 'report.exported',
      actorId: actor.id,
      summary: `Exported ${query.kind} (${period.replace('_', ' to ')})`,
      ip,
    });
    return { filename: `${query.kind}_${period}.csv`, content };
  }

  /** Every month in the range, including empty ones. Days are counted in the report time zone. */
  private async monthly({ from, to }: ReportRange): Promise<MonthlyTotals[]> {
    const zone = this.timeZone;
    const rows = await this.prisma.$queryRaw<
      {
        month: string;
        charged: bigint | null;
        charge_count: bigint | null;
        collected: bigint | null;
        payment_count: bigint | null;
      }[]
    >`
      WITH months AS (
        SELECT to_char(month, 'YYYY-MM') AS month
        FROM generate_series(
          date_trunc('month', ${from}::date::timestamp),
          date_trunc('month', ${to}::date::timestamp),
          interval '1 month'
        ) AS month
      ), charged AS (
        SELECT to_char(created_at AT TIME ZONE ${zone}, 'YYYY-MM') AS month,
               SUM(amount_minor) AS total, COUNT(*) AS n
        FROM cv_charges WHERE ${this.chargedWithin({ from, to })} GROUP BY 1
      ), collected AS (
        SELECT to_char(received_on, 'YYYY-MM') AS month, SUM(amount_minor) AS total, COUNT(*) AS n
        FROM payments WHERE received_on BETWEEN ${from}::date AND ${to}::date GROUP BY 1
      )
      SELECT months.month, charged.total AS charged, charged.n AS charge_count,
             collected.total AS collected, collected.n AS payment_count
      FROM months
      LEFT JOIN charged ON charged.month = months.month
      LEFT JOIN collected ON collected.month = months.month
      ORDER BY months.month`;
    return rows.map((row) => ({
      month: row.month,
      chargedMinor: toNumber(row.charged),
      chargeCount: toNumber(row.charge_count),
      collectedMinor: toNumber(row.collected),
      paymentCount: toNumber(row.payment_count),
    }));
  }

  private chargedWithin({ from, to }: ReportRange): Prisma.Sql {
    const zone = this.timeZone;
    return Prisma.sql`created_at >= (${from}::date)::timestamp AT TIME ZONE ${zone}
      AND created_at < (${to}::date + 1)::timestamp AT TIME ZONE ${zone}`;
  }

  private receivedWithin({ from, to }: ReportRange): Prisma.DateTimeFilter {
    return { gte: fromCalendarDate(from), lte: fromCalendarDate(to) };
  }

  private async usersCsv(): Promise<string> {
    const rows = await this.prisma.$queryRaw<AccountTotalsRow[]>`
      SELECT ${accountTotals.columns} ${accountTotals.from} WHERE ${isBillable}
      ORDER BY LOWER(u.full_name), u.id`;
    return toCsv(
      [
        'Name',
        'Email',
        'Status',
        'CVs',
        'Downloaded CVs',
        'Charged (NPR)',
        'Paid (NPR)',
        'Outstanding (NPR)',
        'Unapplied credit (NPR)',
        'Last payment',
      ],
      rows.map((row) => [
        row.full_name,
        row.email,
        row.is_active ? 'Active' : 'Inactive',
        toNumber(row.cv_count),
        toNumber(row.downloaded_count),
        minorToDecimalString(toNumber(row.charged)),
        minorToDecimalString(toNumber(row.paid)),
        minorToDecimalString(toNumber(row.outstanding)),
        minorToDecimalString(toNumber(row.credit)),
        row.last_payment_on,
      ]),
    );
  }

  private async chargesCsv(range: ReportRange): Promise<string> {
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        created_at: Date;
        full_name: string;
        email: string;
        cv_title: string;
        amount_minor: number;
        paid_minor: number;
        currency: string;
      }[]
    >`
      SELECT ch.id, ch.created_at, u.full_name, u.email, ch.cv_title, ch.amount_minor,
             ch.paid_minor, ch.currency
      FROM (SELECT * FROM cv_charges WHERE ${this.chargedWithin(range)}) ch
      JOIN users u ON u.id = ch.user_id
      ORDER BY ch.created_at, ch.id`;
    const labels = { UNPAID: 'Unpaid', PARTIALLY_PAID: 'Partially paid', PAID: 'Paid' };
    return toCsv(
      ['Date', 'User', 'Email', 'CV', 'Amount', 'Paid', 'Remaining', 'Currency', 'Status', 'Charge ID'],
      rows.map((row) => [
        todayIn(this.timeZone, row.created_at),
        row.full_name,
        row.email,
        row.cv_title,
        minorToDecimalString(row.amount_minor),
        minorToDecimalString(row.paid_minor),
        minorToDecimalString(row.amount_minor - row.paid_minor),
        row.currency,
        labels[chargeStatus(row.amount_minor, row.paid_minor)],
        row.id,
      ]),
    );
  }

  private async paymentsCsv(range: ReportRange): Promise<string> {
    const rows = await this.prisma.payment.findMany({
      where: { receivedOn: this.receivedWithin(range) },
      orderBy: [{ receivedOn: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      include: {
        user: { select: { fullName: true, email: true } },
        recordedBy: { select: { fullName: true } },
      },
    });
    return toCsv(
      [
        'Received',
        'User',
        'Email',
        'Amount',
        'Applied to charges',
        'Unapplied credit',
        'Currency',
        'Method',
        'Reference',
        'Notes',
        'Recorded by',
        'Payment ID',
      ],
      rows.map((row) => [
        toCalendarDate(row.receivedOn),
        row.user.fullName,
        row.user.email,
        minorToDecimalString(row.amountMinor),
        minorToDecimalString(row.allocatedMinor),
        minorToDecimalString(row.amountMinor - row.allocatedMinor),
        row.currency,
        PAYMENT_METHOD_LABELS[row.method satisfies PaymentMethod],
        row.referenceNumber,
        row.notes,
        row.recordedBy.fullName,
        row.id,
      ]),
    );
  }

  private async monthlyCsv(range: ReportRange): Promise<string> {
    const rows = await this.monthly(range);
    return toCsv(
      ['Month', 'Charged (NPR)', 'Charges', 'Collected (NPR)', 'Payments'],
      rows.map((row) => [
        row.month,
        minorToDecimalString(row.chargedMinor),
        row.chargeCount,
        minorToDecimalString(row.collectedMinor),
        row.paymentCount,
      ]),
    );
  }
}
