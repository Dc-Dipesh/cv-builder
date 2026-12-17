import { cvDataDraftSchema, emptyCvData, passwordSchema, uuidSchema } from '@europass/shared';
import { describe, expect, it } from 'vitest';
import { niceTicks } from '@/components/dashboard/chart-scale';
import { moveSection, toggleHidden } from '@/features/cvs/editor/section-order';
import { moneyText } from '@/schemas/money';
import { formatCalendarDate, formatMonth, monthsAgo, today } from './dates';
import { createId } from './id';
import { generatePassword } from './password';
import { toFileName } from './save-file';

describe('generatePassword', () => {
  it('always meets the password rules and never repeats', () => {
    const passwords = Array.from({ length: 200 }, generatePassword);
    for (const password of passwords) expect(passwordSchema.safeParse(password).success).toBe(true);
    expect(new Set(passwords).size).toBe(200);
  });
});

it('creates valid UUIDs', () => {
  expect(uuidSchema.safeParse(createId()).success).toBe(true);
});

describe('dates', () => {
  it('shows calendar dates without shifting them by time zone', () => {
    expect(formatCalendarDate('2026-03-01')).toBe('1 Mar 2026');
    expect(formatMonth('2026-12')).toBe('Dec 2026');
  });

  it('counts months back across a new year', () => {
    const now = new Date(2026, 0, 31, 12);
    expect(today(now)).toBe('2026-01-31');
    expect(monthsAgo(2, now)).toBe('2025-11-01');
  });
});

describe('toFileName', () => {
  it('keeps every script and drops what file systems refuse', () => {
    expect(toFileName('CV', 'आशा गुरुङ')).toBe('CV_आशा_गुरुङ');
    expect(toFileName('CV', 'A/B: "C"?')).toBe('CV_A_B_C');
    expect(toFileName('  ')).toBe('CV');
  });
});

describe('niceTicks', () => {
  it('starts at zero and covers the highest value with round steps', () => {
    expect(niceTicks(0)).toEqual([0]);
    expect(niceTicks(87)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(100_000)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
    for (const max of [1, 7, 1234, 98_765_432]) {
      const ticks = niceTicks(max);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
  });
});

describe('moneyText', () => {
  const read = (text: string, allowZero = false) => moneyText({ allowZero }).safeParse(text);
  it('turns typed amounts into paisa', () => {
    expect(read('1,250.5').data).toBe(125_050);
    expect(read('0', true).data).toBe(0);
  });
  it.each([
    ['', 'Enter an amount'],
    ['0', 'Enter an amount greater than zero'],
    ['12.345', 'Enter an amount such as 1,250 or 1250.50'],
    ['-5', 'Enter an amount such as 1,250 or 1250.50'],
  ])('refuses %o', (text, message) => {
    expect(read(text).error?.issues[0]?.message).toBe(message);
  });
});

describe('section order', () => {
  it('moves a section past its neighbour and stops at the ends', () => {
    const data = emptyCvData();
    expect(moveSection(data, 'education', -1).slice(0, 3)).toEqual([
      'summary',
      'education',
      'workExperience',
    ]);
    expect(moveSection(data, 'summary', -1)).toEqual(data.layout.order);
    expect(moveSection(data, 'additional', 1)).toEqual(data.layout.order);
    data.layout.order = moveSection(data, 'education', -1);
    data.layout.hidden = toggleHidden(data, 'awards');
    expect(cvDataDraftSchema.safeParse(data).success).toBe(true);
    expect(toggleHidden(data, 'awards')).toEqual([]);
  });
});
