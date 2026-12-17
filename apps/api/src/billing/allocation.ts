/** Pure allocation rules, kept apart from the database so they can be tested exhaustively. */

export interface Outstanding {
  id: string;
  remainingMinor: number;
}

export interface Allocation {
  id: string;
  amountMinor: number;
}

export class AllocationError extends Error {}

/** Uses up an amount on the given items in order, stopping when either runs out. */
export function allocateInOrder(amountMinor: number, items: readonly Outstanding[]): Allocation[] {
  const allocations: Allocation[] = [];
  let left = amountMinor;
  for (const item of items) {
    if (left <= 0) break;
    const portion = Math.min(left, item.remainingMinor);
    if (portion <= 0) continue;
    allocations.push({ id: item.id, amountMinor: portion });
    left -= portion;
  }
  return allocations;
}

/**
 * Decides which charges a payment pays. Charges the administrator picked come first, then the
 * remainder pays the oldest open charges. Whatever is still left is unapplied credit, so credit
 * only ever exists when nothing is owed.
 */
export function planPayment(
  amountMinor: number,
  openCharges: readonly Outstanding[],
  chosen: readonly Allocation[] = [],
): Allocation[] {
  const remaining = new Map(openCharges.map((charge) => [charge.id, charge.remainingMinor]));
  const planned = new Map<string, number>();
  let left = amountMinor;

  for (const { id, amountMinor: portion } of chosen) {
    const owed = remaining.get(id);
    if (owed === undefined) {
      throw new AllocationError('One of the selected charges is already paid or is not this user’s');
    }
    if (planned.has(id)) throw new AllocationError('A charge can only be selected once');
    if (portion <= 0 || portion > owed) {
      throw new AllocationError('An allocation is larger than what is owed on that charge');
    }
    planned.set(id, portion);
    remaining.set(id, owed - portion);
    left -= portion;
  }
  if (left < 0) throw new AllocationError('The allocations add up to more than the payment');

  const oldestFirst = openCharges.map(({ id }) => ({ id, remainingMinor: remaining.get(id) ?? 0 }));
  for (const { id, amountMinor: portion } of allocateInOrder(left, oldestFirst)) {
    planned.set(id, (planned.get(id) ?? 0) + portion);
  }
  return [...planned].map(([id, portion]) => ({ id, amountMinor: portion }));
}
