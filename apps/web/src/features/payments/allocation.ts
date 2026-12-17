import { type OpenCharge, parseMoneyToMinor } from '@europass/shared';

export interface AllocationPreview {
  /** What each open charge would receive, by charge ID. */
  applied: Map<string, number>;
  creditMinor: number;
}

export type ManualAllocation =
  | { ok: true; allocations: { chargeId: string; amountMinor: number }[] }
  | { ok: false; message: string };

/**
 * Shows what the server will do with a payment before it is recorded: the chosen amounts first,
 * then whatever is left goes to the oldest charges, and the rest becomes credit. The server does
 * its own calculation; nothing here is sent as a result.
 */
export function previewAllocation(
  amountMinor: number,
  charges: OpenCharge[],
  chosen: { chargeId: string; amountMinor: number }[] = [],
): AllocationPreview {
  const applied = new Map(chosen.map(({ chargeId, amountMinor: amount }) => [chargeId, amount]));
  let left = amountMinor - chosen.reduce((sum, item) => sum + item.amountMinor, 0);
  for (const charge of charges) {
    if (left <= 0) break;
    const already = applied.get(charge.id) ?? 0;
    const next = Math.min(left, charge.remainingMinor - already);
    if (next > 0) applied.set(charge.id, already + next);
    left -= Math.max(0, next);
  }
  return { applied, creditMinor: Math.max(0, left) };
}

/** Turns what was typed beside each charge into allocations, or explains what is wrong. */
export function readManualAllocation(
  typed: Record<string, string>,
  charges: OpenCharge[],
  amountMinor: number,
): ManualAllocation {
  const allocations: { chargeId: string; amountMinor: number }[] = [];
  for (const charge of charges) {
    const text = typed[charge.id]?.trim() ?? '';
    if (text === '') continue;
    const amount = parseMoneyToMinor(text);
    if (amount === null) {
      return { ok: false, message: `Enter a valid amount for “${charge.cvTitle}”` };
    }
    if (amount > charge.remainingMinor) {
      return { ok: false, message: `“${charge.cvTitle}” does not have that much left to pay` };
    }
    if (amount > 0) allocations.push({ chargeId: charge.id, amountMinor: amount });
  }
  const total = allocations.reduce((sum, item) => sum + item.amountMinor, 0);
  if (total > amountMinor) {
    return { ok: false, message: 'The amounts below add up to more than the payment' };
  }
  return { ok: true, allocations };
}
