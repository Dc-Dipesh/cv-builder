/**
 * All money is held as integer minor units (paisa). Nothing in the platform does
 * floating-point arithmetic on an amount.
 */
export const DEFAULT_CURRENCY = 'NPR';

/** NPR 10,000,000.00. Keeps any single amount inside a PostgreSQL INTEGER. */
export const MAX_AMOUNT_MINOR = 1_000_000_000;

// Nepal groups digits in lakh and crore, which en-IN implements.
const grouping = new Intl.NumberFormat('en-IN');

export function formatMoney(
  amountMinor: number,
  currency: string = DEFAULT_CURRENCY,
  options: { trimZeros?: boolean } = {},
): string {
  const negative = amountMinor < 0;
  const absolute = Math.abs(Math.trunc(amountMinor));
  const major = grouping.format(Math.floor(absolute / 100));
  const minor = String(absolute % 100).padStart(2, '0');
  const fraction = options.trimZeros && minor === '00' ? '' : `.${minor}`;
  return `${negative ? '-' : ''}${currency} ${major}${fraction}`;
}

/** Plain decimal string, for CSV files and form inputs. */
export function minorToDecimalString(amountMinor: number): string {
  const negative = amountMinor < 0;
  const absolute = Math.abs(Math.trunc(amountMinor));
  return `${negative ? '-' : ''}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

/** Parses what a person types ("1,250.5") to minor units, or null when it is not an amount. */
export function parseMoneyToMinor(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, '');
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return minor <= MAX_AMOUNT_MINOR ? minor : null;
}
