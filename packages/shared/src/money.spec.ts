import { describe, expect, it } from 'vitest';
import { formatMoney, MAX_AMOUNT_MINOR, minorToDecimalString, parseMoneyToMinor } from './money.js';

describe('money', () => {
  it('formats paisa with lakh grouping', () => {
    expect(formatMoney(20_000)).toBe('NPR 200.00');
    expect(formatMoney(12_345_678)).toBe('NPR 1,23,456.78');
    expect(formatMoney(-5)).toBe('-NPR 0.05');
    expect(formatMoney(20_000, 'NPR', { trimZeros: true })).toBe('NPR 200');
    expect(formatMoney(20_050, 'NPR', { trimZeros: true })).toBe('NPR 200.50');
  });

  it('parses typed amounts without floating point error', () => {
    expect(parseMoneyToMinor('200')).toBe(20_000);
    expect(parseMoneyToMinor('1,250.5')).toBe(125_050);
    expect(parseMoneyToMinor('0.29')).toBe(29);
    expect(parseMoneyToMinor(' 1.10 ')).toBe(110);
  });

  it.each(['', '-5', '1.234', 'abc', '1e5', '.', '5.', '999999999'])('rejects %j', (input) => {
    expect(parseMoneyToMinor(input)).toBeNull();
  });

  it('round-trips through the decimal form', () => {
    for (const value of [0, 1, 99, 100, 20_050, MAX_AMOUNT_MINOR]) {
      expect(parseMoneyToMinor(minorToDecimalString(value))).toBe(value);
    }
  });
});
