import { beforeAll, describe, expect, it } from 'vitest';
import { CLAIMED_ITEMS, DEFAULT_CHOICES, STEPS, VERDICTS, buildFrames, makeDocs } from '../src/demo/script';
import type { Choices, DocHashes, Frame } from '../src/demo/script';
import { sha256Text } from '../src/lib/hash';
import { checkInventory } from '../src/lib/inventory';

let hashes: DocHashes;
let docs: ReturnType<typeof makeDocs>;

beforeAll(async () => {
  docs = makeDocs();
  hashes = { inventory: await sha256Text(docs.inventory), ownerReport: await sha256Text(docs.ownerReport), holderReport: await sha256Text(docs.holderReport) };
});

const last = (f: Frame[]) => f[f.length - 1];

describe('demo documents', () => {
  it('the inventory passes the same check the contract tooling uses', () => {
    expect(checkInventory(docs.inventory, 5)).toEqual([]);
    expect(docs.inventory.endsWith('\n')).toBe(true);
    expect(new TextEncoder().encode(docs.inventory).length).toBeLessThan(30_000);
  });
  it('hashes are real 0x + 64 lowercase hex', () => {
    for (const h of Object.values(hashes)) expect(h).toMatch(/^0x[0-9a-f]{64}$/);
  });
});

describe('default story', () => {
  it('produces one frame per step and ends exactly as the live-report loan A', () => {
    const frames = buildFrames(DEFAULT_CHOICES, hashes);
    expect(frames).toHaveLength(STEPS.length);
    const end = last(frames);
    expect(end.loan?.status).toBe('settled');
    expect(end.loan?.settlement).toBe('review_ruled');
    expect(end.loan?.deductedWei).toBe(450_000_000_000_000n);
    expect(end.loan?.returnedWei).toBe(1_550_000_000_000_000n);
    expect(end.loan?.deductedMask).toBe(0b10010);
    expect(end.accounting.contractBalance).toBe(0n);
    expect(end.accounting.solvent).toBe(true);
    // wallets: Mara +0.00045, Theo -0.00045
    expect(end.wallet.mara).toBe(10_000_000_000_000_000n + 450_000_000_000_000n);
    expect(end.wallet.theo).toBe(10_000_000_000_000_000n - 450_000_000_000_000n);
  });

  it('shows the three teaching refusals with the contract\'s exact messages', () => {
    const msgs = last(buildFrames(DEFAULT_CHOICES, hashes)).events.filter((e) => !e.ok).map((e) => e.message);
    expect(msgs).toEqual([
      '[EXPECTED] Only the named holder may accept',
      '[EXPECTED] Inventory hash does not match the offer',
      '[EXPECTED] Property is not due back yet',
    ]);
  });

  it('every frame is internally consistent', () => {
    for (const f of buildFrames(DEFAULT_CHOICES, hashes)) {
      expect(f.accounting.solvent).toBe(true);
      expect(f.accounting.accountedLiabilities).toBe(f.accounting.contractBalance);
      expect(f.events.length).toBeGreaterThanOrEqual(f.stepEvents.length);
    }
  });

  it('the clock only moves forwards', () => {
    const times = buildFrames(DEFAULT_CHOICES, hashes).map((f) => f.now);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });
});

describe('alternative outcomes', () => {
  const run = (c: Partial<Choices>) => last(buildFrames({ ...DEFAULT_CHOICES, ...c }, hashes));

  it('accepting every claimed item settles at once and skips validators', () => {
    const frames = buildFrames({ ...DEFAULT_CHOICES, accept: CLAIMED_ITEMS }, hashes);
    expect(frames[9].loan?.status).toBe('settled');
    expect(frames[9].loan?.settlement).toBe('claim_accepted_by_holder');
    expect(frames[10].note).toMatch(/Skipped/);
    expect(frames[11].note).toMatch(/Already settled/);
    expect(last(frames).loan?.deductedWei).toBe(900_000_000_000_000n);
  });

  it('accepting nothing sends all four items to validators', () => {
    const f = buildFrames({ ...DEFAULT_CHOICES, accept: [] }, hashes);
    expect(f[9].claim?.disputedItems).toEqual([2, 3, 4, 5]);
    expect(last(f).loan?.deductedMask).toBe(0b10010 | 0b10000); // I2 and I5 damaged by the scripted verdict
  });

  it.each([
    ['allfine', 0n, 0n],
    ['steering', 0n, 0n],
  ] as const)('%s: only the accepted item I5 (0.00015) is deducted, stake returned', (verdict, _a, forfeited) => {
    const end = run({ verdict });
    expect(end.loan?.deductedWei).toBe(150_000_000_000_000n);
    expect(end.loan?.stakeForfeitedWei).toBe(forfeited);
  });

  it('steering is recorded as owner_foul, tampering forfeits the stake', () => {
    expect(run({ verdict: 'steering' }).claim?.ruling).toBe('owner_foul');
    const t = run({ verdict: 'tampered' });
    expect(t.claim?.ruling).toBe('owner_evidence_tampered');
    expect(t.loan?.stakeForfeitedWei).toBe(300_000_000_000_000n);
    expect(t.credit.mara).toBe(0n);
    expect(t.wallet.mara).toBe(10_000_000_000_000_000n - 300_000_000_000_000n + 150_000_000_000_000n);
  });

  it('an unreachable host costs one retry and then rules normally', () => {
    const frames = buildFrames({ ...DEFAULT_CHOICES, verdict: 'unreachable' }, hashes);
    expect(frames[10].reviewCalls).toHaveLength(2);
    expect(frames[10].reviewCalls[0].decisive).toBe(false);
    expect(frames[10].reviewCalls[1].decisive).toBe(true);
    expect(last(frames).loan?.deductedWei).toBe(450_000_000_000_000n);
  });

  it('every combination of choices runs without a script error and balances the books', () => {
    const subsets: number[][] = [];
    for (let m = 0; m < 16; m += 1) subsets.push(CLAIMED_ITEMS.filter((_, i) => m & (1 << i)));
    for (const accept of subsets) {
      for (const v of VERDICTS) {
        const frames = buildFrames({ accept, verdict: v.id }, hashes);
        const end = last(frames);
        expect(end.loan?.status, `${accept}/${v.id}`).toBe('settled');
        expect(end.accounting.contractBalance, `${accept}/${v.id}`).toBe(0n);
        expect(end.wallet.mara + end.wallet.theo).toBe(20_000_000_000_000_000n);
      }
    }
  });
});
