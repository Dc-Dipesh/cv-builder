import type { OpenCharge } from '@europass/shared';
import { describe, expect, it } from 'vitest';
import { previewAllocation, readManualAllocation } from './allocation';

const charge = (id: string, remainingMinor: number): OpenCharge => ({
  id,
  cvId: id,
  cvTitle: `CV ${id}`,
  amountMinor: 100_000,
  paidMinor: 100_000 - remainingMinor,
  remainingMinor,
  currency: 'NPR',
  createdAt: '2026-01-01T00:00:00.000Z',
});
const charges = [charge('a', 40_000), charge('b', 100_000)];

describe('previewAllocation', () => {
  it('pays the oldest charge first', () => {
    const { applied, creditMinor } = previewAllocation(70_000, charges);
    expect(Object.fromEntries(applied)).toEqual({ a: 40_000, b: 30_000 });
    expect(creditMinor).toBe(0);
  });

  it('keeps what is left over as credit', () => {
    expect(previewAllocation(150_000, charges).creditMinor).toBe(10_000);
    expect(previewAllocation(500, []).creditMinor).toBe(500);
  });

  it('honours chosen amounts, then spreads the rest', () => {
    const { applied, creditMinor } = previewAllocation(90_000, charges, [
      { chargeId: 'b', amountMinor: 60_000 },
    ]);
    expect(Object.fromEntries(applied)).toEqual({ a: 30_000, b: 60_000 });
    expect(creditMinor).toBe(0);
  });

  it('allocates nothing for nothing', () => {
    expect(previewAllocation(0, charges).applied.size).toBe(0);
  });
});

describe('readManualAllocation', () => {
  it('reads amounts and skips empty and zero ones', () => {
    expect(readManualAllocation({ a: '', b: '1,000' }, charges, 100_000)).toEqual({
      ok: true,
      allocations: [{ chargeId: 'b', amountMinor: 100_000 }],
    });
    expect(readManualAllocation({ a: '0' }, charges, 100)).toEqual({ ok: true, allocations: [] });
  });

  it.each([
    [{ a: 'abc' }, 100_000, 'Enter a valid amount'],
    [{ a: '400.01' }, 100_000, 'does not have that much left'],
    [{ a: '400', b: '700' }, 100_000, 'add up to more than the payment'],
  ])('explains what is wrong with %o', (typed, amount, message) => {
    expect(readManualAllocation(typed, charges, amount)).toEqual({
      ok: false,
      message: expect.stringContaining(message),
    });
  });
});
