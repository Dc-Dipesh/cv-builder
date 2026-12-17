import { randomUUID } from 'node:crypto';
import type { Transaction } from '@europass/shared';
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
  user = await t.createAccount('USER');
});

/** Downloads `count` new CVs, so the user owes `count` times the price. */
async function owe(count: number): Promise<string[]> {
  for (let index = 1; index <= count; index += 1) {
    await t.download(user, await t.createCv(user, `CV ${index}`));
  }
  const charges = await t.prisma.cvCharge.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'asc' },
  });
  return charges.map(({ id }) => id);
}
const paidPerCharge = async () =>
  (await t.prisma.cvCharge.findMany({ orderBy: { createdAt: 'asc' } })).map((row) => row.paidMinor);

describe('recording a payment', () => {
  it('settles a balance in full and keeps the history', async () => {
    await owe(2);
    const payment = await t.pay(admin, user.id, 2 * PRICE, {
      method: 'ESEWA',
      referenceNumber: 'TX-1',
      notes: 'Paid at the counter',
    });
    expect(payment).toMatchObject({
      amountMinor: 2 * PRICE,
      allocatedMinor: 2 * PRICE,
      unappliedMinor: 0,
      currency: 'NPR',
      method: 'ESEWA',
      referenceNumber: 'TX-1',
      receivedOn: '2026-01-15',
      recordedBy: { id: admin.id },
    });
    expect(payment.allocations.map(({ cvTitle }) => cvTitle)).toEqual(['CV 1', 'CV 2']);
    expect(await t.balance(user)).toMatchObject({
      outstandingMinor: 0,
      unappliedCreditMinor: 0,
      totalChargedMinor: 2 * PRICE,
      totalPaidMinor: 2 * PRICE,
      chargeCount: 2,
    });
    await t.expectLedgerConsistent();
  });

  it('applies a partial payment to the oldest charges first', async () => {
    await owe(3);
    await t.pay(admin, user.id, PRICE + 5_000);
    expect(await paidPerCharge()).toEqual([PRICE, 5_000, 0]);
    expect((await t.balance(user)).outstandingMinor).toBe(2 * PRICE - 5_000);

    const { body } = await t.as(user).get('/billing/me/transactions?type=CHARGE').expect(200);
    expect(body.items.map((row: Transaction) => row.chargeStatus)).toEqual([
      'UNPAID',
      'PARTIALLY_PAID',
      'PAID',
    ]);
    await t.pay(admin, user.id, 2 * PRICE - 5_000);
    expect(await paidPerCharge()).toEqual([PRICE, PRICE, PRICE]);
    await t.expectLedgerConsistent();
  });

  it('pays the selected charges before the oldest', async () => {
    const [, , third = ''] = await owe(3);
    await t.pay(admin, user.id, PRICE + 1_000, {
      allocations: [{ chargeId: third, amountMinor: PRICE }],
    });
    expect(await paidPerCharge()).toEqual([1_000, 0, PRICE]);
    await t.expectLedgerConsistent();
  });

  it('keeps an overpayment as credit and spends it on the next CVs', async () => {
    await owe(1);
    const payment = await t.pay(admin, user.id, 2 * PRICE + 5_000);
    expect(payment.unappliedMinor).toBe(PRICE + 5_000);
    expect(await t.balance(user)).toMatchObject({
      outstandingMinor: 0,
      unappliedCreditMinor: PRICE + 5_000,
    });

    const second = await t.download(user, await t.createCv(user, 'From credit'));
    expect(second).toMatchObject({ charged: true, outstandingMinor: 0 });
    expect((await t.balance(user)).unappliedCreditMinor).toBe(5_000);

    const third = await t.download(user, await t.createCv(user, 'Partly from credit'));
    expect(third.outstandingMinor).toBe(PRICE - 5_000);
    expect((await t.balance(user)).unappliedCreditMinor).toBe(0);
    await t.expectLedgerConsistent();
  });

  it('accepts money before anything is owed', async () => {
    await t.pay(admin, user.id, PRICE);
    expect((await t.balance(user)).unappliedCreditMinor).toBe(PRICE);
    expect((await t.download(user, await t.createCv(user))).outstandingMinor).toBe(0);
    await t.expectLedgerConsistent();
  });

  it('still works for someone whose account is deactivated', async () => {
    await owe(1);
    await t.as(admin).patch(`/users/${user.id}/status`).send({ isActive: false }).expect(200);
    await t.pay(admin, user.id, PRICE);
    const { body } = await t.as(admin).get(`/admin/billing/users/${user.id}`).expect(200);
    expect(body).toMatchObject({ outstandingMinor: 0, openCharges: [] });
  });
});

describe('rejected payments leave no trace', () => {
  it('for invalid allocations', async () => {
    const [first = ''] = await owe(1);
    const stranger = await t.createAccount('USER');
    await t.download(stranger, await t.createCv(stranger));
    const foreign = await t.prisma.cvCharge.findFirstOrThrow({ where: { userId: stranger.id } });
    const attempt = (allocations: { chargeId: string; amountMinor: number }[]) =>
      t.paymentRequest(admin, user.id, { amountMinor: PRICE, allocations });

    for (const allocations of [
      [{ chargeId: foreign.id, amountMinor: 100 }],
      [{ chargeId: randomUUID(), amountMinor: 100 }],
      [{ chargeId: first, amountMinor: PRICE + 1 }],
    ]) {
      const { body } = await attempt(allocations).expect(409);
      expect(body.code).toBe('INVALID_ALLOCATION');
    }
    expect(await t.prisma.payment.count()).toBe(0);
    expect((await t.balance(user)).outstandingMinor).toBe(PRICE);
  });

  it.each([
    ['zero', { amountMinor: 0 }],
    ['a negative amount', { amountMinor: -500 }],
    ['a fraction of a paisa', { amountMinor: 10.5 }],
    ['another currency', { currency: 'USD' as 'NPR' }],
    ['an unknown method', { method: 'CRYPTO' as 'CASH' }],
    ['a future date', { receivedOn: '2999-01-01' }],
    ['an impossible date', { receivedOn: '2026-02-30' }],
  ])('for %s', async (_, input) => {
    await t.paymentRequest(admin, user.id, input).expect(400);
    expect(await t.prisma.payment.count()).toBe(0);
  });

  it('for an unknown user', async () => {
    await t.paymentRequest(admin, randomUUID(), {}).expect(404);
  });
});

describe('repeated and simultaneous requests', () => {
  it('record a form once however often it is submitted', async () => {
    await owe(1);
    const idempotencyKey = randomUUID();
    const submit = (amountMinor = PRICE) =>
      t.paymentRequest(admin, user.id, { amountMinor, idempotencyKey });
    const results = await Promise.all([submit(), submit(), submit()]);
    expect(results.map(({ status }) => status)).toEqual([201, 201, 201]);
    expect(new Set(results.map(({ body }) => body.id)).size).toBe(1);
    expect(await t.prisma.payment.count()).toBe(1);
    await submit(999).expect(409);
  });

  it('keep the books balanced under a burst of payments and downloads', async () => {
    const cvs = [];
    for (let index = 0; index < 12; index += 1) cvs.push(await t.createCv(user, `CV ${index}`));
    await Promise.all([
      ...cvs.map((cv) => t.download(user, cv)),
      ...Array.from({ length: 12 }, (_, index) => t.pay(admin, user.id, 7_777 * (index + 1))),
    ]);
    await t.expectLedgerConsistent();
    const balance = await t.balance(user);
    expect(balance.totalChargedMinor).toBe(12 * PRICE);
    expect(balance.totalPaidMinor).toBe(7_777 * 78);
    expect(balance.outstandingMinor - balance.unappliedCreditMinor).toBe(
      balance.totalChargedMinor - balance.totalPaidMinor,
    );
  });
});

describe('history', () => {
  it('shows charges and payments together, newest first', async () => {
    await owe(1);
    await t.pay(admin, user.id, PRICE, { method: 'KHALTI', referenceNumber: 'K-9' });
    const { body } = await t.as(user).get('/billing/me/transactions').expect(200);
    expect(body.total).toBe(2);
    expect(body.items[0]).toMatchObject({
      type: 'PAYMENT',
      paymentMethod: 'KHALTI',
      referenceNumber: 'K-9',
      receivedOn: '2026-01-15',
      appliedMinor: PRICE,
    });
    expect(body.items[1]).toMatchObject({ type: 'CHARGE', cvTitle: 'CV 1', chargeStatus: 'PAID' });
    const { body: admins } = await t
      .as(admin)
      .get(`/admin/billing/users/${user.id}/transactions`)
      .expect(200);
    expect(admins.items).toEqual(body.items);
  });

  it('can be searched and filtered by administrators', async () => {
    await t.pay(admin, user.id, 100, { referenceNumber: 'ABC-1', receivedOn: '2026-01-10' });
    await t.pay(admin, user.id, 200, { method: 'BANK_TRANSFER', receivedOn: '2026-02-10' });
    const total = async (query: string) =>
      (await t.as(admin).get(`/admin/payments?${query}`).expect(200)).body.total;
    expect(await total('')).toBe(2);
    expect(await total('search=abc')).toBe(1);
    expect(await total('method=BANK_TRANSFER')).toBe(1);
    expect(await total('from=2026-01-10&to=2026-01-10')).toBe(1);
    expect(await total(`userId=${admin.id}`)).toBe(0);
  });

  it('lists balances by who owes most', async () => {
    const other = await t.createAccount('USER', 'In credit');
    await owe(2);
    await t.pay(admin, other.id, 300);
    const list = async (filter: string) =>
      (await t.as(admin).get(`/admin/billing?filter=${filter}`).expect(200)).body;
    const all = await list('all');
    expect(all.items[0]).toMatchObject({ userId: user.id, outstandingMinor: 2 * PRICE });
    expect((await list('outstanding')).total).toBe(1);
    expect((await list('credit')).items).toEqual([
      expect.objectContaining({ userId: other.id, unappliedCreditMinor: 300 }),
    ]);
    expect((await list('settled')).total).toBe(0);
  });
});
