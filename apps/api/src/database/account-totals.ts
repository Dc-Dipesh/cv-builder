import { Prisma } from '../generated/prisma/client.js';

export interface AccountTotalsRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  must_change_password: boolean;
  last_login_at: Date | null;
  created_at: Date;
  role: 'ADMIN' | 'USER';
  cv_count: bigint;
  downloaded_count: bigint;
  charge_count: bigint;
  charged: bigint;
  paid: bigint;
  outstanding: bigint;
  credit: bigint;
  last_payment_on: string | null;
}

const outstanding = Prisma.sql`(COALESCE(c.charged, 0) - COALESCE(c.settled, 0))`;
const credit = Prisma.sql`(COALESCE(p.paid, 0) - COALESCE(p.allocated, 0))`;

/** One row per account with its CV and money totals. Shared by every admin list that shows them. */
export const accountTotals = {
  outstanding,
  credit,
  columns: Prisma.sql`
    u.id, u.email, u.full_name, u.phone, u.is_active, u.must_change_password, u.last_login_at,
    u.created_at, r.name::text AS role,
    COALESCE(v.cv_count, 0) AS cv_count,
    COALESCE(v.downloaded_count, 0) AS downloaded_count,
    COALESCE(c.charge_count, 0) AS charge_count,
    COALESCE(c.charged, 0) AS charged,
    COALESCE(p.paid, 0) AS paid,
    ${outstanding} AS outstanding,
    ${credit} AS credit,
    to_char(p.last_payment_on, 'YYYY-MM-DD') AS last_payment_on`,
  from: Prisma.sql`
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS cv_count, COUNT(first_downloaded_at) AS downloaded_count
      FROM cvs GROUP BY user_id
    ) v ON v.user_id = u.id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS charge_count, SUM(amount_minor) AS charged,
             SUM(paid_minor) AS settled
      FROM cv_charges GROUP BY user_id
    ) c ON c.user_id = u.id
    LEFT JOIN (
      SELECT user_id, SUM(amount_minor) AS paid, SUM(allocated_minor) AS allocated,
             MAX(received_on) AS last_payment_on
      FROM payments GROUP BY user_id
    ) p ON p.user_id = u.id`,
};
