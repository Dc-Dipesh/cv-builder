import type { MonthlyTotals } from '@europass/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Account, Harness, PRICE } from './support/harness.js';

let t: Harness;
let admin: Account;
let user: Account;
beforeAll(async () => {
  t = await Harness.start();
});
afterAll(() => t.stop());
beforeEach(async () => {
  await t.reset();
  admin = await t.createAccount('ADMIN');
  user = await t.createAccount('USER', 'Asha Gurung');
});

/** Moves a charge in time, which only works with the immutability trigger switched off. */
async function backdateCharge(cvId: string, createdAt: string): Promise<void> {
  await t.prisma.$transaction([
    t.prisma.$executeRaw`ALTER TABLE cv_charges DISABLE TRIGGER cv_charges_immutable`,
    t.prisma.$executeRaw`UPDATE cv_charges SET created_at = ${createdAt}::timestamptz WHERE cv_id = ${cvId}::uuid`,
    t.prisma.$executeRaw`ALTER TABLE cv_charges ENABLE TRIGGER cv_charges_immutable`,
  ]);
}

describe('overview', () => {
  it('adds up the whole platform', async () => {
    await t.createAccount('USER');
    await t.download(user, await t.createCv(user, 'Paid'));
    await t.download(user, await t.createCv(user, 'Part paid'));
    await t.createCv(user, 'Draft');
    await t.pay(admin, user.id, PRICE + 1_000);
    const { body } = await t.as(admin).get('/admin/reports/overview').expect(200);
    expect(body).toMatchObject({
      currency: 'NPR',
      totalUsers: 2,
      activeUsers: 2,
      totalCvs: 3,
      downloadedCvs: 2,
      totalChargedMinor: 2 * PRICE,
      totalPaidMinor: PRICE + 1_000,
      outstandingMinor: PRICE - 1_000,
      unappliedCreditMinor: 0,
      topBalances: [{ userId: user.id, fullName: 'Asha Gurung', outstandingMinor: PRICE - 1_000 }],
    });
    expect(body.monthly).toHaveLength(12);
    expect(body.monthly.at(-1)).toMatchObject({ chargedMinor: 2 * PRICE, chargeCount: 2 });
  });

  it('works on an empty platform', async () => {
    const { body } = await t.as(admin).get('/admin/reports/overview').expect(200);
    expect(body).toMatchObject({ totalChargedMinor: 0, totalPaidMinor: 0, topBalances: [] });
  });
});

describe('financial report', () => {
  const report = async (from: string, to: string) =>
    (await t.as(admin).get(`/admin/reports/financial?from=${from}&to=${to}`).expect(200)).body;

  it('counts days in Nepal time, not UTC', async () => {
    const cv = await t.createCv(user);
    await t.download(user, cv);
    // 18:30 UTC on 31 March is already 00:15 on 1 April in Kathmandu.
    await backdateCharge(cv.id, '2026-03-31T18:30:00Z');
    expect((await report('2026-03-01', '2026-03-31')).chargedMinor).toBe(0);
    const april = await report('2026-04-01', '2026-04-01');
    expect(april.chargedMinor).toBe(PRICE);
    expect(april.monthly).toEqual([expect.objectContaining({ month: '2026-04', chargeCount: 1 })]);
  });

  it('includes empty months and splits collections by method', async () => {
    await t.pay(admin, user.id, 1_000, { receivedOn: '2026-01-31', method: 'CASH' });
    await t.pay(admin, user.id, 2_000, { receivedOn: '2026-03-01', method: 'KHALTI' });
    await t.pay(admin, user.id, 4_000, { receivedOn: '2026-04-01', method: 'KHALTI' });
    const body = await report('2026-01-31', '2026-03-31');
    expect(body.monthly.map((row: MonthlyTotals) => [row.month, row.collectedMinor])).toEqual([
      ['2026-01', 1_000],
      ['2026-02', 0],
      ['2026-03', 2_000],
    ]);
    expect(body).toMatchObject({ collectedMinor: 3_000, paymentCount: 2 });
    expect(body.byMethod).toEqual(
      expect.arrayContaining([
        { method: 'CASH', amountMinor: 1_000, count: 1 },
        { method: 'KHALTI', amountMinor: 2_000, count: 1 },
        { method: 'ESEWA', amountMinor: 0, count: 0 },
      ]),
    );
  });

  it('rejects a range that runs backwards', async () => {
    await t.as(admin).get('/admin/reports/financial?from=2026-02-01&to=2026-01-01').expect(400);
  });
});

describe('user report', () => {
  it('lists totals per user and sorts them', async () => {
    const other = await t.createAccount('USER', 'Zara');
    await t.download(other, await t.createCv(other));
    const names = async (query: string) =>
      (await t.as(admin).get(`/admin/reports/users?${query}`).expect(200)).body.items.map(
        (row: { fullName: string }) => row.fullName,
      );
    expect(await names('')).toEqual(['Zara', 'Asha Gurung']);
    expect(await names('sort=name')).toEqual(['Asha Gurung', 'Zara']);
    expect(await names('search=zar')).toEqual(['Zara']);
  });
});

describe('CSV export', () => {
  const csv = async (kind: string) => {
    const response = await t
      .as(admin)
      .get(`/admin/reports/export?kind=${kind}&from=2026-01-01&to=2099-12-31`)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks).toString('utf8')));
      })
      .expect(200);
    expect(response.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(response.get('Content-Disposition')).toMatch(/^attachment; filename="[\w.-]+\.csv"$/);
    return (response.body as string).split('\r\n');
  };

  it('exports every kind with amounts as decimals', async () => {
    await t.download(user, await t.createCv(user, 'One, two'));
    await t.pay(admin, user.id, 5_050, { referenceNumber: '=HYPERLINK("http://evil")' });

    const [usersHeader, usersRow] = await csv('users');
    expect(usersHeader).toMatch(/^﻿Name,Email,Status/);
    expect(usersRow).toContain('200.00,50.50,149.50,0.00');
    const [, chargesRow] = await csv('charges');
    expect(chargesRow).toContain('"One, two",200.00,50.50,149.50,NPR,Partially paid');
    const [, paymentsRow] = await csv('payments');
    expect(paymentsRow).toContain('50.50,50.50,0.00,NPR,Cash');
    expect(paymentsRow).toContain(`"'=HYPERLINK(""http://evil"")"`);
    const [, monthlyRow] = await csv('monthly');
    expect(monthlyRow).toBe('2026-01,0.00,0,50.50,1');
  });

  it('is written to the activity log', async () => {
    await csv('users');
    const { body } = await t
      .as(admin)
      .get('/admin/audit-logs?action=report.exported')
      .expect(200);
    expect(body.total).toBe(1);
    expect(body.items[0].actor.id).toBe(admin.id);
  });
});

describe('activity log', () => {
  it('filters by date and rejects unknown actions', async () => {
    const total = async (query: string) =>
      (await t.as(admin).get(`/admin/audit-logs?${query}`).expect(200)).body.total;
    expect(await total('')).toBe(2);
    expect(await total('to=2020-01-01')).toBe(0);
    expect(await total('from=2020-01-01')).toBe(2);
    await t.as(admin).get('/admin/audit-logs?action=nope').expect(400);
  });
});

describe('health', () => {
  it('reports the database', async () => {
    const { body } = await t.http.get('/api/health').expect(200);
    expect(body).toEqual({ status: 'ok', database: 'ok' });
  });
});
