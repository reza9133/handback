import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { METHODS } from '../src/lib/methods';

const ABI_PATH = resolve(__dirname, '../../artifacts/handback.abi.json');

// The ABI lives one level above frontend/. When the frontend is used on its own the file is absent and the check is skipped.
describe.skipIf(!existsSync(ABI_PATH))('METHODS matches artifacts/handback.abi.json', () => {
  const abi = JSON.parse(readFileSync(ABI_PATH, 'utf8')) as { methods: Record<string, { params: [string, string][]; readonly: boolean; payable: boolean; ret: string }> };

  it('lists exactly the same method names', () => {
    expect(METHODS.map((m) => m.name).sort()).toEqual(Object.keys(abi.methods).sort());
  });

  for (const m of METHODS) {
    it(`${m.name}: parameters, kind and return type agree`, () => {
      const spec = abi.methods[m.name];
      expect(spec).toBeDefined();
      expect(m.params.map((p) => [p.name, p.type])).toEqual(spec.params);
      expect(m.kind === 'view').toBe(spec.readonly);
      expect(m.kind === 'payable').toBe(Boolean(spec.payable));
      expect(m.returns.split(' ')[0]).toBe(spec.ret.split(' ')[0]);
    });
  }
});
