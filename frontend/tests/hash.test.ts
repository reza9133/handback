import { describe, expect, it } from 'vitest';
import { sha256Fallback, sha256Hex, sha256Text, utf8 } from '../src/lib/hash';

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

describe('sha256', () => {
  const vectors: [string, string][] = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
  ];
  it.each(vectors)('pure fallback matches the known vector for %j', (input, expected) => {
    expect(hex(sha256Fallback(utf8(input)))).toBe(expected);
  });

  it('handles the multi-block boundary cases (55, 56, 63, 64, 65 bytes)', async () => {
    for (const n of [55, 56, 63, 64, 65, 119, 120, 1000]) {
      const data = utf8('a'.repeat(n));
      expect(hex(sha256Fallback(data))).toBe((await sha256Hex(data)).slice(2));
    }
  });

  it('returns 0x-prefixed lowercase hex of the exact bytes', async () => {
    const h = await sha256Text('abc');
    expect(h).toBe('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(h).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('hashes bytes, so a trailing newline changes the result', async () => {
    expect(await sha256Text('x')).not.toBe(await sha256Text('x\n'));
  });
});
