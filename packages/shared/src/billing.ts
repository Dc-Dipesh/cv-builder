import { z } from 'zod';
import {
  calendarDateSchema,
  isoDateTimeSchema,
  paginationQuerySchema,
  searchSchema,
  uuidSchema,
} from './common.js';
import { PAYMENT_METHODS } from './constants.js';
import { DEFAULT_CURRENCY, MAX_AMOUNT_MINOR } from './money.js';

const minor = z.number().int();
const personRef = z.object({ id: z.string(), fullName: z.string(), email: z.string() });

export const CHARGE_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'PAID'] as const;
export type ChargeStatus = (typeof CHARGE_STATUSES)[number];

export function chargeStatus(amountMinor: number, paidMinor: number): ChargeStatus {
  if (paidMinor >= amountMinor) return 'PAID';
  return paidMinor > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
}

export const balanceSchema = z.object({
  currency: z.string(),
  chargeCount: z.number().int(),
  totalChargedMinor: minor,
  totalPaidMinor: minor.describe('Everything received, including unapplied credit'),
  outstandingMinor: minor.describe('Charges not yet covered by a payment'),
  unappliedCreditMinor: minor.describe('Received but not yet allocated to a charge'),
});
export type Balance = z.infer<typeof balanceSchema>;

export const userBillingSummarySchema = balanceSchema.extend({
  currentPriceMinor: minor.nullable(),
  totalCvs: z.number().int(),
  downloadedCvs: z.number().int(),
});
export type UserBillingSummary = z.infer<typeof userBillingSummarySchema>;

export const listTransactionsQuerySchema = paginationQuerySchema.extend({
  type: z.enum(['CHARGE', 'PAYMENT']).optional(),
});
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export const transactionSchema = z.object({
  id: z.string(),
  type: z.enum(['CHARGE', 'PAYMENT']),
  occurredAt: isoDateTimeSchema,
  amountMinor: minor,
  currency: z.string(),
  appliedMinor: minor.describe('Charge: amount paid so far. Payment: amount allocated to charges.'),
  chargeStatus: z.enum(CHARGE_STATUSES).nullable(),
  cvId: z.string().nullable(),
  cvTitle: z.string().nullable(),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
  referenceNumber: z.string().nullable(),
  receivedOn: z.string().nullable(),
});
export type Transaction = z.infer<typeof transactionSchema>;

export const listBalancesQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  filter: z.enum(['all', 'outstanding', 'credit', 'settled']).default('all'),
});
export type ListBalancesQuery = z.infer<typeof listBalancesQuerySchema>;

export const userBalanceRowSchema = balanceSchema.extend({
  userId: z.string(),
  fullName: z.string(),
  email: z.string(),
  isActive: z.boolean(),
  lastPaymentOn: z.string().nullable(),
});
export type UserBalanceRow = z.infer<typeof userBalanceRowSchema>;

export const openChargeSchema = z.object({
  id: z.string(),
  cvId: z.string(),
  cvTitle: z.string(),
  amountMinor: minor,
  paidMinor: minor,
  remainingMinor: minor,
  currency: z.string(),
  createdAt: isoDateTimeSchema,
});
export type OpenCharge = z.infer<typeof openChargeSchema>;

export const adminUserBillingSchema = userBillingSummarySchema.extend({
  user: personRef.extend({ isActive: z.boolean() }),
  openCharges: z.array(openChargeSchema),
});
export type AdminUserBilling = z.infer<typeof adminUserBillingSchema>;

const positiveAmount = minor
  .min(1, 'Enter an amount greater than zero')
  .max(MAX_AMOUNT_MINOR, 'Amount is too large');

export const createPaymentSchema = z.object({
  userId: uuidSchema,
  amountMinor: positiveAmount,
  currency: z
    .literal(DEFAULT_CURRENCY, `Only ${DEFAULT_CURRENCY} is supported`)
    .default(DEFAULT_CURRENCY),
  method: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  receivedOn: calendarDateSchema,
  idempotencyKey: uuidSchema.describe(
    'Generated once per form. Sending the same key again returns the original payment.',
  ),
  allocations: z
    .array(z.object({ chargeId: uuidSchema, amountMinor: positiveAmount }))
    .max(200)
    .optional()
    .describe('Charges to pay first. Anything left over goes to the oldest unpaid charges.'),
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const listPaymentsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  userId: uuidSchema.optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  from: calendarDateSchema.optional(),
  to: calendarDateSchema.optional(),
});
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;

export const paymentSchema = z.object({
  id: z.string(),
  user: personRef,
  amountMinor: minor,
  allocatedMinor: minor,
  unappliedMinor: minor,
  currency: z.string(),
  method: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().nullable(),
  notes: z.string().nullable(),
  receivedOn: z.string(),
  recordedBy: personRef,
  createdAt: isoDateTimeSchema,
});
export type Payment = z.infer<typeof paymentSchema>;

export const paymentDetailSchema = paymentSchema.extend({
  allocations: z.array(
    z.object({
      id: z.string(),
      chargeId: z.string(),
      cvId: z.string(),
      cvTitle: z.string(),
      chargeAmountMinor: minor,
      amountMinor: minor,
      createdAt: isoDateTimeSchema,
    }),
  ),
});
export type PaymentDetail = z.infer<typeof paymentDetailSchema>;

export const updatePricingSchema = z.object({
  amountMinor: minor.min(0, 'Enter zero or more').max(MAX_AMOUNT_MINOR, 'Amount is too large'),
  note: z.string().trim().max(300).optional(),
});
export type UpdatePricingInput = z.infer<typeof updatePricingSchema>;

export const pricingSchema = z.object({
  id: z.string(),
  amountMinor: minor,
  currency: z.string(),
  effectiveFrom: isoDateTimeSchema,
});
export type Pricing = z.infer<typeof pricingSchema>;

export const pricingHistoryItemSchema = pricingSchema.extend({
  note: z.string().nullable(),
  changedBy: z.string().nullable(),
  chargeCount: z.number().int(),
});
export type PricingHistoryItem = z.infer<typeof pricingHistoryItemSchema>;
