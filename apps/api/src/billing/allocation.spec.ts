import { describe, expect, it } from 'vitest';
import { allocateInOrder, AllocationError, planPayment } from './allocation.js';

const charges = [
  { id: 'a', remainingMinor: 200 },
  { id: 'b', remainingMinor: 150 },
  { id: 'c', remainingMinor: 200 },
];

describe('allocateInOrder', () => {
  it('fills items in order and stops when the amount runs out', () => {
    expect(allocateInOrder(250, charges)).toEqual([
      { id: 'a', amountMinor: 200 },
      { id: 'b', amountMinor: 50 },
    ]);
  });

  it('skips settled items and never creates empty allocations', () => {
    expect(allocateInOrder(10, [{ id: 'x', remainingMinor: 0 }, ...charges])).toEqual([
      { id: 'a', amountMinor: 10 },
    ]);
    expect(allocateInOrder(0, charges)).toEqual([]);
  });
});

describe('planPayment', () => {
  it('pays the oldest charges first by default', () => {
    expect(planPayment(350, charges)).toEqual([
      { id: 'a', amountMinor: 200 },
      { id: 'b', amountMinor: 150 },
    ]);
  });

  it('leaves an overpayment unallocated', () => {
    const plan = planPayment(1000, charges);
    expect(plan.reduce((sum, item) => sum + item.amountMinor, 0)).toBe(550);
  });

  it('honours chosen charges, then falls back to oldest first', () => {
    expect(planPayment(300, charges, [{ id: 'c', amountMinor: 200 }])).toEqual([
      { id: 'c', amountMinor: 200 },
      { id: 'a', amountMinor: 100 },
    ]);
  });

  it('merges a partly chosen charge with its automatic remainder', () => {
    expect(planPayment(200, charges, [{ id: 'a', amountMinor: 50 }])).toEqual([
      { id: 'a', amountMinor: 200 },
    ]);
  });

  it.each([
    ['an unknown charge', [{ id: 'z', amountMinor: 1 }]],
    ['more than is owed', [{ id: 'b', amountMinor: 151 }]],
    ['a repeated charge', [{ id: 'a', amountMinor: 1 }, { id: 'a', amountMinor: 1 }]],
    ['a negative amount', [{ id: 'a', amountMinor: -5 }]],
    ['more than the payment', [{ id: 'a', amountMinor: 200 }, { id: 'c', amountMinor: 200 }]],
  ])('rejects %s', (_, chosen) => {
    expect(() => planPayment(300, charges, chosen)).toThrow(AllocationError);
  });

  it('never over-allocates a payment or a charge, whatever the amounts', () => {
    for (let round = 0; round < 500; round += 1) {
      const open = Array.from({ length: round % 6 }, (_, index) => ({
        id: String(index),
        remainingMinor: 1 + ((round * 37 + index * 101) % 500),
      }));
      const amount = 1 + ((round * 7919) % 2000);
      const plan = planPayment(amount, open);
      const total = plan.reduce((sum, item) => sum + item.amountMinor, 0);
      const owed = open.reduce((sum, item) => sum + item.remainingMinor, 0);
      expect(total).toBe(Math.min(amount, owed));
      for (const item of plan) {
        expect(item.amountMinor).toBeGreaterThan(0);
        expect(item.amountMinor).toBeLessThanOrEqual(
          open.find(({ id }) => id === item.id)?.remainingMinor ?? 0,
        );
      }
    }
  });
});
