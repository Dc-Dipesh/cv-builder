import {
  AUDIT_ACTIONS,
  calendarDateSchema,
  CV_STATUSES,
  PAYMENT_METHODS,
  ROLE_NAMES,
  USER_REPORT_SORTS,
  uuidSchema,
} from '@europass/shared';
import { z } from 'zod';

/** Filters live in the URL, so they survive a reload and can be shared. Bad values are ignored. */
const optional = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);

const list = { page: optional(z.number().int().min(1)), search: optional(z.string().max(120)) };

export const usersSearch = z.object({
  ...list,
  role: optional(z.enum(ROLE_NAMES)),
  status: optional(z.enum(['active', 'inactive'])),
  sort: optional(z.enum(['newest', 'name', 'outstanding'])),
});

export const myCvsSearch = z.object({ ...list, view: optional(z.enum(['archived'])) });

export const adminCvsSearch = z.object({
  ...list,
  status: optional(z.enum(CV_STATUSES)),
});

export const transactionsSearch = z.object({
  page: list.page,
  type: optional(z.enum(['CHARGE', 'PAYMENT'])),
});

export const balancesSearch = z.object({
  ...list,
  filter: optional(z.enum(['outstanding', 'credit', 'settled'])),
});

export const paymentsSearch = z.object({
  ...list,
  method: optional(z.enum(PAYMENT_METHODS)),
  from: optional(calendarDateSchema),
  to: optional(calendarDateSchema),
  /** Opens the form for this user, so other pages can link straight to it. */
  record: optional(uuidSchema),
});

export const reportsSearch = z.object({
  ...list,
  from: optional(calendarDateSchema),
  to: optional(calendarDateSchema),
  sort: optional(z.enum(USER_REPORT_SORTS)),
});

export const activitySearch = z.object({
  ...list,
  action: optional(z.enum(AUDIT_ACTIONS)),
  from: optional(calendarDateSchema),
  to: optional(calendarDateSchema),
});
