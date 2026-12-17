import { z } from 'zod';
import {
  calendarDateSchema,
  isoDateTimeSchema,
  paginationQuerySchema,
  searchSchema,
} from './common.js';
import { PAYMENT_METHODS } from './constants.js';

const minor = z.number().int();

export const monthlyTotalsSchema = z.object({
  month: z.string().describe('YYYY-MM'),
  chargedMinor: minor,
  collectedMinor: minor,
  chargeCount: z.number().int(),
  paymentCount: z.number().int(),
});
export type MonthlyTotals = z.infer<typeof monthlyTotalsSchema>;

export const overviewReportSchema = z.object({
  currency: z.string(),
  totalUsers: z.number().int(),
  activeUsers: z.number().int(),
  totalCvs: z.number().int(),
  downloadedCvs: z.number().int(),
  totalChargedMinor: minor,
  totalPaidMinor: minor,
  outstandingMinor: minor,
  unappliedCreditMinor: minor,
  collectedThisMonthMinor: minor,
  monthly: z.array(monthlyTotalsSchema).describe('The last 12 months, oldest first'),
  topBalances: z.array(
    z.object({ userId: z.string(), fullName: z.string(), outstandingMinor: minor }),
  ),
});
export type OverviewReport = z.infer<typeof overviewReportSchema>;

const rangeShape = { from: calendarDateSchema, to: calendarDateSchema };
const isOrdered = (value: { from: string; to: string }) => value.from <= value.to;
const orderError = { path: ['to'], message: 'The end date is before the start date' };

export const reportRangeSchema = z.object(rangeShape).refine(isOrdered, orderError);
export type ReportRange = z.infer<typeof reportRangeSchema>;

export const financialReportSchema = z.object({
  currency: z.string(),
  from: z.string(),
  to: z.string(),
  chargedMinor: minor,
  chargeCount: z.number().int(),
  collectedMinor: minor,
  paymentCount: z.number().int(),
  byMethod: z.array(
    z.object({ method: z.enum(PAYMENT_METHODS), amountMinor: minor, count: z.number().int() }),
  ),
  monthly: z.array(monthlyTotalsSchema),
});
export type FinancialReport = z.infer<typeof financialReportSchema>;

export const USER_REPORT_SORTS = ['charged', 'outstanding', 'downloads', 'name'] as const;
export const usersReportQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  sort: z.enum(USER_REPORT_SORTS).default('charged'),
});
export type UsersReportQuery = z.infer<typeof usersReportQuerySchema>;

export const userReportRowSchema = z.object({
  userId: z.string(),
  fullName: z.string(),
  email: z.string(),
  isActive: z.boolean(),
  cvCount: z.number().int(),
  downloadedCvCount: z.number().int(),
  chargedMinor: minor,
  paidMinor: minor,
  outstandingMinor: minor,
  unappliedCreditMinor: minor,
  lastLoginAt: isoDateTimeSchema.nullable(),
});
export type UserReportRow = z.infer<typeof userReportRowSchema>;

export const EXPORT_KINDS = ['users', 'charges', 'payments', 'monthly'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];
export const exportQuerySchema = z
  .object({ kind: z.enum(EXPORT_KINDS), ...rangeShape })
  .refine(isOrdered, orderError);
export type ExportQuery = z.infer<typeof exportQuerySchema>;

export const AUDIT_ACTION_LABELS = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in',
  'auth.logout': 'Signed out',
  'auth.password_changed': 'Changed password',
  'auth.token_reuse': 'Session revoked',
  'user.created': 'Created user',
  'user.updated': 'Edited user',
  'user.activated': 'Activated user',
  'user.deactivated': 'Deactivated user',
  'user.password_reset': 'Reset password',
  'cv.created': 'Created CV',
  'cv.deleted': 'Deleted draft CV',
  'cv.archived': 'Archived CV',
  'cv.restored': 'Restored CV',
  'cv.downloaded': 'Downloaded CV',
  'billing.charged': 'Charged for CV',
  'payment.recorded': 'Recorded payment',
  'pricing.updated': 'Changed price',
  'template.updated': 'Edited template',
  'report.exported': 'Exported report',
} as const;
export type AuditAction = keyof typeof AUDIT_ACTION_LABELS;
export const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as [AuditAction, ...AuditAction[]];

export const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  action: z.enum(AUDIT_ACTIONS).optional(),
  from: calendarDateSchema.optional(),
  to: calendarDateSchema.optional(),
});
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;

export const auditLogSchema = z.object({
  id: z.string(),
  action: z.string(),
  actor: z.object({ id: z.string(), fullName: z.string(), email: z.string() }).nullable(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  summary: z.string(),
  ip: z.string().nullable(),
  createdAt: isoDateTimeSchema,
});
export type AuditLog = z.infer<typeof auditLogSchema>;
