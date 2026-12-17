import { Injectable } from '@nestjs/common';
import {
  type CreatePaymentInput,
  formatMoney,
  type ListPaymentsQuery,
  type Paginated,
  type Payment,
  PAYMENT_METHOD_LABELS,
  type PaymentDetail,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { BillingService } from '../billing/billing.service.js';
import { ApiException } from '../common/api.exception.js';
import { fromCalendarDate, toCalendarDate, todayIn } from '../common/dates.js';
import { AppConfig } from '../config/config.module.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const person = { select: { id: true, fullName: true, email: true } } as const;
const withPeople = { user: person, recordedBy: person } as const;

type PaymentRow = Prisma.PaymentGetPayload<{ include: typeof withPeople }>;

const toPayment = (row: PaymentRow): Payment => ({
  id: row.id,
  user: row.user,
  amountMinor: row.amountMinor,
  allocatedMinor: row.allocatedMinor,
  unappliedMinor: row.amountMinor - row.allocatedMinor,
  currency: row.currency,
  method: row.method,
  referenceNumber: row.referenceNumber,
  notes: row.notes,
  receivedOn: toCalendarDate(row.receivedOn),
  recordedBy: row.recordedBy,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  async create(
    actor: AuthUser,
    input: CreatePaymentInput,
    ip: string | null,
  ): Promise<PaymentDetail> {
    if (input.receivedOn > todayIn(this.config.env.REPORT_TIMEZONE)) {
      throw ApiException.invalid([
        { path: 'receivedOn', message: 'The received date cannot be in the future' },
      ]);
    }
    const user = await this.prisma.user.findUnique({ where: { id: input.userId } });
    if (!user) throw ApiException.notFound('User');

    const paymentId = await this.prisma.$transaction(async (tx) => {
      await this.billing.lockAccount(input.userId, tx);

      const repeated = await tx.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (repeated) {
        if (repeated.userId === input.userId && repeated.amountMinor === input.amountMinor) {
          return repeated.id;
        }
        throw ApiException.conflict('This form was already used to record a different payment');
      }

      const payment = await tx.payment.create({
        data: {
          userId: input.userId,
          amountMinor: input.amountMinor,
          currency: input.currency,
          method: input.method,
          referenceNumber: input.referenceNumber || null,
          notes: input.notes || null,
          receivedOn: fromCalendarDate(input.receivedOn),
          recordedById: actor.id,
          idempotencyKey: input.idempotencyKey,
        },
      });
      const usedMinor = await this.billing.allocatePayment(payment, input.allocations, tx);
      await this.audit.record(
        {
          action: 'payment.recorded',
          actorId: actor.id,
          entity: { type: 'Payment', id: payment.id },
          summary:
            `${formatMoney(payment.amountMinor, payment.currency)} received from ${user.fullName} ` +
            `by ${PAYMENT_METHOD_LABELS[payment.method]}`,
          metadata: {
            userId: user.id,
            amountMinor: payment.amountMinor,
            allocatedMinor: usedMinor,
          },
          ip,
        },
        tx,
      );
      return payment.id;
    });
    return this.get(paymentId);
  }

  async get(id: string): Promise<PaymentDetail> {
    const row = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        ...withPeople,
        allocations: {
          orderBy: { createdAt: 'asc' },
          include: { charge: { select: { cvId: true, cvTitle: true, amountMinor: true } } },
        },
      },
    });
    if (!row) throw ApiException.notFound('Payment');
    return {
      ...toPayment(row),
      allocations: row.allocations.map((allocation) => ({
        id: allocation.id,
        chargeId: allocation.chargeId,
        cvId: allocation.charge.cvId,
        cvTitle: allocation.charge.cvTitle,
        chargeAmountMinor: allocation.charge.amountMinor,
        amountMinor: allocation.amountMinor,
        createdAt: allocation.createdAt.toISOString(),
      })),
    };
  }

  async list(query: ListPaymentsQuery): Promise<Paginated<Payment>> {
    const contains = query.search
      ? ({ contains: query.search, mode: 'insensitive' } as const)
      : undefined;
    const where: Prisma.PaymentWhereInput = {
      userId: query.userId,
      method: query.method,
      receivedOn: {
        gte: query.from ? fromCalendarDate(query.from) : undefined,
        lte: query.to ? fromCalendarDate(query.to) : undefined,
      },
      ...(contains && {
        OR: [
          { referenceNumber: contains },
          { notes: contains },
          { user: { fullName: contains } },
          { user: { email: contains } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: withPeople,
        orderBy: [{ receivedOn: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items: rows.map(toPayment), total, page: query.page, pageSize: query.pageSize };
  }
}
