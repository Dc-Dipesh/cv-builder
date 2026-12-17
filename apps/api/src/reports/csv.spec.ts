import { describe, expect, it } from 'vitest';
import { toCsv } from './csv.js';

const body = (rows: Parameters<typeof toCsv>[1]) => toCsv(['a'], rows).split('\r\n')[1];

describe('toCsv', () => {
  it('starts with a byte order mark and ends every line with CRLF', () => {
    expect(toCsv(['a', 'b'], [['1', null]])).toBe('﻿a,b\r\n1,\r\n');
  });

  it('quotes separators, quotes and line breaks', () => {
    expect(body([['x,y']])).toBe('"x,y"');
    expect(body([['say "hi"']])).toBe('"say ""hi"""');
    expect(toCsv(['a'], [['two\nlines']])).toContain('"two\nlines"');
  });

  it.each(['=1+1', '+cmd', '@SUM(A1)', '-2+3', '\tx'])('defuses the formula %j', (value) => {
    expect(body([[value]])).toBe(`'${value}`);
  });

  it('leaves negative amounts usable as numbers', () => {
    expect(body([['-12.50']])).toBe('-12.50');
    expect(body([[-5]])).toBe('-5');
  });

  it('keeps Unicode text intact', () => {
    expect(body([['आशा गुरुङ']])).toBe('आशा गुरुङ');
  });
});
