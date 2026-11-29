import { describe, expect, it } from 'vitest';
import { checkInventory } from '../src/lib/inventory';
import { validateAddress, validateHash, validateHttpsUrl, validateLoanId, validateWindows } from '../src/lib/validate';

describe('validateHttpsUrl mirrors the contract', () => {
  const ok = ['https://raw.githubusercontent.com/reza9133/handback/c72e5d70c6ba659b2f7499dd9239d2ca41716214/fixtures/live/inv.md', 'https://example.org/a/b.md', 'https://a.b.example.com:443/x'];
  const bad: [string, RegExp][] = [
    ['http://example.org/x', /https/],
    ['https://user:pw@example.org/x', /credentials/],
    ['https://example.org:8443/x', /port/i],
    ['https://example.org/x#frag', /fragment/],
    ['https://localhost/x', /local/i],
    ['https://box.local/x', /local/i],
    ['https://127.0.0.1/x', /IP/],
    ['https://[::1]/x', /IP/],
    ['https://example/x', /domain/],
    ['https://exa mple.org/x', /spaces|valid/],
    ['', /Enter/],
  ];
  it.each(ok)('accepts %s', (u) => expect(validateHttpsUrl(u)).toBeNull());
  it.each(bad)('rejects %s', (u, re) => expect(validateHttpsUrl(u)).toMatch(re));
  it('rejects URLs over 512 characters', () => expect(validateHttpsUrl('https://example.org/' + 'a'.repeat(520))).toMatch(/512/));
});

describe('ids, addresses and hashes', () => {
  it('loan ids', () => {
    for (const v of ['kit-1', 'A', 'a.b_c-d', 'x'.repeat(64)]) expect(validateLoanId(v)).toBeNull();
    for (const v of ['', '-a', 'a b', 'x'.repeat(65), 'é']) expect(validateLoanId(v)).not.toBeNull();
  });
  it('addresses', () => {
    expect(validateAddress('0xEB9cBe5C44D4d54E2127193cDF6e18E1212D074B')).toBeNull();
    expect(validateAddress('0x' + '0'.repeat(40))).not.toBeNull();
    expect(validateAddress('0x123')).not.toBeNull();
  });
  it('hashes', () => {
    expect(validateHash('0x' + 'a'.repeat(64))).toBeNull();
    expect(validateHash('0x' + 'a'.repeat(63))).not.toBeNull();
    expect(validateHash('a'.repeat(64))).not.toBeNull();
  });
});

describe('validateWindows', () => {
  const now = 1_000_000;
  const good = { now, acceptBy: now + 3600, returnBy: now + 3600 + 86400, claimWindow: 3600, respondWindow: 3600 };
  it('accepts a sound set', () => expect(validateWindows(good)).toEqual({}));
  it('flags each broken bound', () => {
    expect(validateWindows({ ...good, acceptBy: now + 60 }).acceptBy).toBeTruthy();
    expect(validateWindows({ ...good, acceptBy: now + 31 * 86400 }).acceptBy).toBeTruthy();
    expect(validateWindows({ ...good, returnBy: good.acceptBy + 60 }).returnBy).toBeTruthy();
    expect(validateWindows({ ...good, returnBy: good.acceptBy + 91 * 86400 }).returnBy).toBeTruthy();
    expect(validateWindows({ ...good, claimWindow: 60 }).claimWindow).toBeTruthy();
    expect(validateWindows({ ...good, claimWindow: 15 * 86400 }).claimWindow).toBeTruthy();
    expect(validateWindows({ ...good, respondWindow: 8 * 86400 }).respondWindow).toBeTruthy();
  });
});

describe('checkInventory', () => {
  it('passes a well formed document', () => expect(checkInventory('I1: a\nI2: b\n', 2)).toEqual([]));
  it('finds missing, duplicated and out-of-range items', () => {
    expect(checkInventory('I1: a\n', 2)[0]).toMatch(/I2/);
    expect(checkInventory('I1: a\nI1: again\n', 1)[0]).toMatch(/appears/);
    expect(checkInventory('I1: a\nI3: stray\n', 1).join(' ')).toMatch(/I3.*outside/);
  });
  it('does not confuse I1 with I10 or mid-line mentions', () => {
    expect(checkInventory('I1: lens, see also I2\nI2: bag\n', 2)).toEqual([]);
  });
});
