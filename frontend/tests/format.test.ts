import { describe, expect, it } from 'vitest';
import { formatGen, itemsToMask, maskToItems, parseGen, plural, sumCaps } from '../src/lib/format';

describe('parseGen', () => {
  it('parses decimals exactly into wei', () => {
    expect(parseGen('1')).toBe(10n ** 18n);
    expect(parseGen('0.0003')).toBe(300_000_000_000_000n);
    expect(parseGen('0.000000000000000001')).toBe(1n);
    expect(parseGen(' 2.5 ')).toBe(2_500_000_000_000_000_000n);
  });
  it('never goes through floating point', () => {
    expect(parseGen('0.1')).toBe(100_000_000_000_000_000n);
    expect(parseGen('0.3')).toBe(300_000_000_000_000_000n);
    expect(parseGen('123456789.123456789123456789')).toBe(123456789123456789123456789n);
  });
  it('rejects malformed input', () => {
    for (const bad of ['', '.', '-1', '1e3', '1,5', 'abc', '0.0000000000000000001', '1.2.3']) expect(parseGen(bad)).toBeNull();
  });
});

describe('formatGen', () => {
  it('formats and trims', () => {
    expect(formatGen(0n)).toBe('0');
    expect(formatGen(10n ** 18n)).toBe('1');
    expect(formatGen(450_000_000_000_000n)).toBe('0.00045');
    expect(formatGen(1_550_000_000_000_000n)).toBe('0.00155');
  });
  it('round-trips', () => {
    for (const s of ['0.0004', '0.00025', '12.5', '0.000001']) expect(formatGen(parseGen(s) as bigint)).toBe(s);
  });
});

describe('masks', () => {
  it('bit n-1 is item In', () => {
    expect(itemsToMask([1, 3])).toBe(5);
    expect(itemsToMask([2, 5])).toBe(18);
    expect(itemsToMask([1, 2, 3, 4, 5, 6, 7, 8])).toBe(255);
    expect(maskToItems(18)).toEqual([2, 5]);
    expect(maskToItems(0)).toEqual([]);
  });
  it('rejects items outside 1..8', () => {
    expect(() => itemsToMask([0])).toThrow();
    expect(() => itemsToMask([9])).toThrow();
  });
  it('sums caps by mask', () => {
    expect(sumCaps([4n, 3n, 2n, 1n], 0b1010)).toBe(4n);
  });
});

describe('plural', () => {
  it('pluralises', () => {
    expect(plural(1, 'item')).toBe('1 item');
    expect(plural(3, 'item')).toBe('3 items');
  });
});
