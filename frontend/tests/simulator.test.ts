import { describe, expect, it } from 'vitest';
import { ContractError, HandbackSim, LIMITS, decide, retryDelay } from '../src/demo/simulator';
import type { Analysis, Observation } from '../src/demo/simulator';
import { actionsFor, projectSettlement } from '../src/lib/model';

const OWNER = '0x4d61726100000000000000000000000000000001';
const HOLDER = '0x5468656f00000000000000000000000000000002';
const STRANGER = '0x5472616e00000000000000000000000000000003';
const H = (c: string) => '0x' + c.repeat(64);
const INV = H('a');
const OWN_REPORT = H('b');
const HOLD_REPORT = H('c');
const URL = 'https://demo.example.org/handback/doc.md';
const CAPS = [400_000_000_000_000n, 300_000_000_000_000n, 250_000_000_000_000n, 200_000_000_000_000n, 150_000_000_000_000n];
const DEPOSIT = 2_000_000_000_000_000n;
const STAKE = 300_000_000_000_000n;
const T0 = 1_800_000_000;

function setup(opts: { holderReport?: boolean } = {}) {
  const sim = new HandbackSim(T0);
  sim.depositCredit(OWNER, STAKE);
  sim.depositCredit(HOLDER, DEPOSIT);
  sim.openLoan(OWNER, {
    loanId: 'kit', holder: HOLDER, title: 'Photo kit', summary: 'Camera kit', inventoryUrl: URL, inventoryHash: INV,
    itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE,
    acceptBy: T0 + 3600, returnBy: T0 + 3600 + 86400, claimWindow: 3600, respondWindow: 3600,
  });
  sim.acceptLoan(HOLDER, OWNER, 'kit', INV);
  sim.advance(86400);
  if (opts.holderReport) sim.handBack(HOLDER, OWNER, 'kit', URL, HOLD_REPORT);
  else sim.handBack(HOLDER, OWNER, 'kit', '', '');
  return sim;
}

const analysis = (items: Analysis['items'], over: Partial<Analysis> = {}): Observation => ({
  kind: 'analysis',
  analysis: { items, ownerInstructionAttempt: 'no', holderInstructionAttempt: 'no', confidence: 95, rationale: 'because', ...over },
});

const total = (s: HandbackSim) => {
  const a = s.getAccounting();
  return a.totalCredits + a.totalLockedDeposits + a.totalLockedStakes;
};

describe('decision rules (ports of _decision and _retry_delay)', () => {
  const base: Analysis = { items: ['damaged'], ownerInstructionAttempt: 'no', holderInstructionAttempt: 'no', confidence: 90, rationale: '' };
  it('decides', () => {
    expect(decide(base)).toBe('ruled');
    expect(decide({ ...base, confidence: 79 })).toBe('inconclusive');
    expect(decide({ ...base, confidence: 80 })).toBe('ruled');
    expect(decide({ ...base, items: ['unclear'] })).toBe('inconclusive');
    expect(decide({ ...base, ownerInstructionAttempt: 'yes' })).toBe('owner_foul');
    expect(decide({ ...base, holderInstructionAttempt: 'yes' })).toBe('holder_foul');
    expect(decide({ ...base, ownerInstructionAttempt: 'yes', holderInstructionAttempt: 'yes' })).toBe('owner_foul');
    expect(decide({ ...base, ownerInstructionAttempt: 'unclear' })).toBe('inconclusive');
    expect(decide({ ...base, confidence: 10, ownerInstructionAttempt: 'yes' })).toBe('inconclusive');
  });
  it('cooldown doubles from 60 s to 3600 s', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(retryDelay)).toEqual([60, 120, 240, 480, 960, 1920, 3600, 3600]);
  });
});

describe('figures from the contract\'s live Studionet report', () => {
  it('loan A: I2 ruled damaged, holder accepts I5 -> 450000000000000 wei deducted, 1550000000000000 returned', () => {
    const sim = setup({ holderReport: true });
    sim.advance(100);
    sim.fileClaim(OWNER, 'kit', 0b11110, URL, OWN_REPORT);
    sim.advance(10);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0b10000, '', '');
    expect(sim.getClaim(OWNER, 'kit').disputedItems).toEqual([2, 3, 4]);
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'not_damaged', 'not_damaged']));
    sim.settleLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.status).toBe('settled');
    expect(loan.settlement).toBe('review_ruled');
    expect(loan.deductedWei).toBe(450_000_000_000_000n);
    expect(loan.deductedMask).toBe(0b10010);
    expect(loan.returnedWei).toBe(1_550_000_000_000_000n);
    expect(loan.stakeForfeitedWei).toBe(0n);
    expect(sim.getAvailableCredit(OWNER)).toBe(450_000_000_000_000n + STAKE);
    expect(sim.getAvailableCredit(HOLDER)).toBe(1_550_000_000_000_000n);
  });

  it('loan B: owner steering voids the dispute, whole deposit returned', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b11, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(HOLDER, OWNER, 'kit', () => analysis(['damaged', 'damaged'], { ownerInstructionAttempt: 'yes', confidence: 94 }));
    expect(sim.getClaim(OWNER, 'kit').ruling).toBe('owner_foul');
    sim.settleLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.settlement).toBe('review_owner_foul');
    expect(loan.deductedWei).toBe(0n);
    expect(loan.returnedWei).toBe(DEPOSIT);
    expect(loan.stakeForfeitedWei).toBe(0n);
  });

  it('loan C: owner evidence hash mismatch forfeits the stake to the holder', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b11, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => ({ kind: 'evidence_issue', party: 'owner', reason: 'hash_mismatch' }));
    const claim = sim.getClaim(OWNER, 'kit');
    expect(claim.ruling).toBe('owner_evidence_tampered');
    expect(claim.reason).toBe('owner:hash_mismatch');
    sim.settleLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.stakeForfeitedWei).toBe(STAKE);
    expect(sim.getAvailableCredit(HOLDER)).toBe(DEPOSIT + STAKE);
    expect(sim.getAvailableCredit(OWNER)).toBe(0n);
  });
});

describe('payout table', () => {
  it('release early credits the whole deposit to the holder and returns the stake', () => {
    const sim = setup();
    sim.releaseLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.settlement).toBe('released_by_owner');
    expect(sim.getAvailableCredit(HOLDER)).toBe(DEPOSIT);
    expect(sim.getAvailableCredit(OWNER)).toBe(STAKE);
  });

  it('no claim: anyone settles after the claim window', () => {
    const sim = setup();
    expect(() => sim.settleLoan(OWNER, 'kit')).toThrow('Claim window is still open');
    sim.advance(3600 * 2);
    sim.settleLoan(OWNER, 'kit');
    expect(sim.getLoan(OWNER, 'kit').settlement).toBe('no_claim_deposit_returned');
  });

  it('holder accepts everything: settles immediately, no review needed', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b101, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0b101, '', '');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.status).toBe('settled');
    expect(loan.settlement).toBe('claim_accepted_by_holder');
    expect(loan.deductedWei).toBe(CAPS[0] + CAPS[2]);
  });

  it('owner withdraws the claim: only accepted items stand', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b111, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0b001, '', '');
    sim.withdrawClaim(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.settlement).toBe('review_claim_withdrawn');
    expect(loan.deductedWei).toBe(CAPS[0]);
  });

  it('holder foul deducts every disputed item', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['not_damaged', 'not_damaged'], { holderInstructionAttempt: 'yes' }));
    sim.settleLoan(OWNER, 'kit');
    expect(sim.getLoan(OWNER, 'kit').deductedWei).toBe(CAPS[1] + CAPS[2]);
  });

  it('holder evidence tampered deducts; owner stake is returned', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => ({ kind: 'evidence_issue', party: 'holder', reason: 'hash_mismatch' }));
    sim.settleLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.deductedWei).toBe(CAPS[1] + CAPS[2]);
    expect(loan.stakeForfeitedWei).toBe(0n);
  });

  it('four owner-unavailable strikes void the dispute; four holder strikes deduct it', () => {
    for (const side of ['owner', 'holder'] as const) {
      const sim = setup({ holderReport: true });
      sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
      sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
      for (let i = 0; i < 4; i += 1) {
        sim.reviewClaim(OWNER, OWNER, 'kit', () => ({ kind: 'failure', reason: `${side}_unavailable` }));
        if (i < 3) {
          expect(sim.getClaim(OWNER, 'kit').ruling).toBe('');
          expect(() => sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'damaged']))).toThrow('Review cooldown is active');
          sim.advance(3600);
        }
      }
      expect(sim.getClaim(OWNER, 'kit').ruling).toBe(`${side}_evidence_unavailable`);
      sim.settleLoan(OWNER, 'kit');
      expect(sim.getLoan(OWNER, 'kit').deductedWei).toBe(side === 'owner' ? 0n : CAPS[1] + CAPS[2]);
    }
  });

  it('no decisive finding: settling after the review window deducts nothing (burden unmet)', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'unclear']));
    expect(sim.getClaim(OWNER, 'kit').ruling).toBe('');
    expect(sim.getClaim(OWNER, 'kit').attempts).toBe(1);
    expect(() => sim.settleLoan(OWNER, 'kit')).toThrow('Claim is still under review');
    sim.advance(LIMITS.reviewWindow + 1);
    sim.settleLoan(OWNER, 'kit');
    const loan = sim.getLoan(OWNER, 'kit');
    expect(loan.settlement).toBe('review_burden_unmet');
    expect(loan.deductedWei).toBe(0n);
  });

  it('three inconclusive assessments exhaust the budget and allow settling at once', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    for (let i = 0; i < 3; i += 1) {
      sim.reviewClaim(HOLDER, OWNER, 'kit', () => analysis(['unclear', 'unclear'], { confidence: 40 }));
      sim.advance(3600);
    }
    expect(() => sim.reviewClaim(HOLDER, OWNER, 'kit', () => analysis(['damaged', 'damaged']))).toThrow('Review budget exhausted for this claim');
    sim.settleLoan(OWNER, 'kit');
    expect(sim.getLoan(OWNER, 'kit').deductedWei).toBe(0n);
  });

  it('a decisive ruling is final: no second review, no withdrawal', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'not_damaged']));
    sim.advance(3600);
    expect(() => sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['not_damaged', 'not_damaged']))).toThrow('Claim already ruled');
    expect(() => sim.withdrawClaim(OWNER, 'kit')).toThrow('No open claim to withdraw');
  });

  it('model failures are charged to the budget and blame nobody', () => {
    const sim = setup();
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => {
      throw new Error('no consensus');
    });
    const c = sim.getClaim(OWNER, 'kit');
    expect(c.reviewCalls).toBe(1);
    expect(c.attempts).toBe(0);
    expect(c.reason).toBe('consensus_execution_failure');
    expect(c.ownerMisses + c.holderMisses).toBe(0);
  });
});

describe('guards and error messages', () => {
  const rejects = (fn: () => unknown, detail: string) => {
    try {
      fn();
    } catch (e) {
      expect(e).toBeInstanceOf(ContractError);
      expect((e as ContractError).message).toBe(`[EXPECTED] ${detail}`);
      return;
    }
    throw new Error(`expected "[EXPECTED] ${detail}" but nothing was thrown`);
  };

  it('open_loan validation', () => {
    const base = { loanId: 'x', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 2, capsText: `${CAPS[0]},${CAPS[1]}`, deposit: DEPOSIT, stake: STAKE, acceptBy: T0 + 3600, returnBy: T0 + 90000, claimWindow: 3600, respondWindow: 3600 };
    const mk = () => { const s = new HandbackSim(T0); s.depositCredit(OWNER, STAKE); return s; };
    rejects(() => mk().openLoan(OWNER, { ...base, holder: OWNER }), 'Owner cannot lend to itself');
    rejects(() => mk().openLoan(OWNER, { ...base, loanId: '-bad' }), 'Invalid loan id');
    rejects(() => mk().openLoan(OWNER, { ...base, title: '   ' }), 'Invalid title');
    rejects(() => mk().openLoan(OWNER, { ...base, inventoryUrl: 'http://x.org/a' }), 'Invalid HTTPS URL');
    rejects(() => mk().openLoan(OWNER, { ...base, inventoryUrl: 'https://127.0.0.1/a' }), 'IP-literal URL target');
    rejects(() => mk().openLoan(OWNER, { ...base, inventoryHash: '0x12' }), 'Invalid SHA-256');
    rejects(() => mk().openLoan(OWNER, { ...base, itemCount: 9 }), 'Invalid item count');
    rejects(() => mk().openLoan(OWNER, { ...base, deposit: 10n ** 14n }), 'Deposit below minimum');
    rejects(() => mk().openLoan(OWNER, { ...base, capsText: `${CAPS[0]}` }), 'Cap list must have one entry per item');
    rejects(() => mk().openLoan(OWNER, { ...base, capsText: `0.1,${CAPS[1]}` }), 'Invalid item cap');
    rejects(() => mk().openLoan(OWNER, { ...base, capsText: `${10n ** 12n},${CAPS[1]}` }), 'Item cap below minimum');
    rejects(() => mk().openLoan(OWNER, { ...base, capsText: `${DEPOSIT},1${'0'.repeat(14)}` }), 'Caps exceed the deposit');
    rejects(() => mk().openLoan(OWNER, { ...base, stake: 10n ** 13n }), 'Stake below minimum');
    rejects(() => mk().openLoan(OWNER, { ...base, acceptBy: T0 + 60 }), 'Invalid acceptance deadline');
    rejects(() => mk().openLoan(OWNER, { ...base, returnBy: base.acceptBy + 60 }), 'Invalid return deadline');
    rejects(() => mk().openLoan(OWNER, { ...base, claimWindow: 60 }), 'Invalid claim window');
    rejects(() => mk().openLoan(OWNER, { ...base, respondWindow: 8 * 86400 }), 'Invalid response window');
    rejects(() => new HandbackSim(T0).openLoan(OWNER, base), 'Insufficient available credit');
    const s = mk();
    s.openLoan(OWNER, base);
    s.depositCredit(OWNER, STAKE);
    rejects(() => s.openLoan(OWNER, base), 'Duplicate loan id');
  });

  it('role, state and time guards', () => {
    const sim = new HandbackSim(T0);
    sim.depositCredit(OWNER, STAKE);
    sim.depositCredit(HOLDER, DEPOSIT);
    sim.openLoan(OWNER, { loanId: 'k', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE, acceptBy: T0 + 3600, returnBy: T0 + 90000, claimWindow: 3600, respondWindow: 3600 });
    rejects(() => sim.acceptLoan(STRANGER, OWNER, 'k', INV), 'Only the named holder may accept');
    rejects(() => sim.acceptLoan(HOLDER, OWNER, 'k', H('d')), 'Inventory hash does not match the offer');
    rejects(() => sim.expireOffer(OWNER, 'k'), 'Offer has not expired');
    rejects(() => sim.handBack(HOLDER, OWNER, 'k', '', ''), 'Loan cannot be handed back');
    rejects(() => sim.fileClaim(OWNER, 'k', 1, URL, OWN_REPORT), 'Loan is not active');
  });
});

describe('more guards', () => {
  const rejects = (fn: () => unknown, detail: string) => expect(fn).toThrow(`[EXPECTED] ${detail}`);

  it('acceptance and return timing', () => {
    const sim = new HandbackSim(T0);
    sim.depositCredit(OWNER, STAKE);
    sim.depositCredit(HOLDER, DEPOSIT - 1n);
    sim.openLoan(OWNER, { loanId: 'k', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE, acceptBy: T0 + 3600, returnBy: T0 + 90000, claimWindow: 3600, respondWindow: 3600 });
    rejects(() => sim.acceptLoan(HOLDER, OWNER, 'k', INV), 'Insufficient available credit');
    sim.depositCredit(HOLDER, 1n);
    sim.advance(3600);
    rejects(() => sim.acceptLoan(HOLDER, OWNER, 'k', INV), 'Offer is not open');
    sim.expireOffer(OWNER, 'k');
    expect(sim.getLoan(OWNER, 'k').settlement).toBe('offer_expired');
    expect(sim.getAvailableCredit(OWNER)).toBe(STAKE);
    rejects(() => sim.cancelOffer(OWNER, 'k'), 'Offer cannot be cancelled');
  });

  it('claim and response guards', () => {
    const sim = setup();
    rejects(() => sim.fileClaim(HOLDER, 'kit', 1, URL, OWN_REPORT), 'Loan not found');
    rejects(() => sim.fileClaim(OWNER, 'kit', 0, URL, OWN_REPORT), 'Invalid claim mask');
    rejects(() => sim.fileClaim(OWNER, 'kit', 32, URL, OWN_REPORT), 'Invalid claim mask');
    rejects(() => sim.fileClaim(OWNER, 'kit', 1, 'ftp://x.org/a', OWN_REPORT), 'Invalid HTTPS URL');
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    rejects(() => sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT), 'Loan is not active');
    rejects(() => sim.respondToClaim(OWNER, OWNER, 'kit', 0, '', ''), 'Only the holder may respond');
    rejects(() => sim.respondToClaim(HOLDER, OWNER, 'kit', 0b1, '', ''), 'Accepted items must be part of the claim');
    rejects(() => sim.respondToClaim(HOLDER, OWNER, 'kit', 0, URL, ''), 'Report needs both a URL and a SHA-256');
    rejects(() => sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'damaged'])), 'Review window is not open');
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, URL, HOLD_REPORT);
    rejects(() => sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', ''), 'No claim awaiting a response');
    rejects(() => sim.reviewClaim(STRANGER, OWNER, 'kit', () => analysis(['damaged', 'damaged'])), 'Only the owner or the holder may request a review');
  });

  it('a second holder report is refused', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b1, URL, OWN_REPORT);
    rejects(() => sim.respondToClaim(HOLDER, OWNER, 'kit', 0, URL, HOLD_REPORT), 'Holder report already committed');
  });

  it('claim window moves with a late hand-back but not with a missing one', () => {
    const sim = new HandbackSim(T0);
    sim.depositCredit(OWNER, STAKE);
    sim.depositCredit(HOLDER, DEPOSIT);
    sim.openLoan(OWNER, { loanId: 'k', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE, acceptBy: T0 + 3600, returnBy: T0 + 7200, claimWindow: 1800, respondWindow: 3600 });
    sim.acceptLoan(HOLDER, OWNER, 'k', INV);
    rejects(() => sim.fileClaim(OWNER, 'k', 1, URL, OWN_REPORT), 'Property is not due back yet');
    rejects(() => sim.releaseLoan(OWNER, 'k'), 'Property is not due back yet');
    sim.advance(7200 + 600); // 10 minutes late
    sim.handBack(HOLDER, OWNER, 'k', '', '');
    expect(sim.getLoan(OWNER, 'k').claimBy).toBe(T0 + 7800 + 1800);
    sim.advance(1799);
    sim.fileClaim(OWNER, 'k', 1, URL, OWN_REPORT);
  });
});

describe('conservation and accounting', () => {
  it('liabilities equal the contract balance after every step of a full loan, and after withdrawals', () => {
    const sim = new HandbackSim(T0);
    const check = () => {
      const a = sim.getAccounting();
      expect(a.solvent).toBe(true);
      expect(total(sim)).toBe(a.contractBalance);
      expect(a.unallocatedBalance).toBe(0n);
    };
    sim.depositCredit(OWNER, STAKE); check();
    sim.depositCredit(HOLDER, DEPOSIT); check();
    sim.openLoan(OWNER, { loanId: 'kit', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE, acceptBy: T0 + 3600, returnBy: T0 + 90000, claimWindow: 3600, respondWindow: 3600 }); check();
    sim.acceptLoan(HOLDER, OWNER, 'kit', INV); check();
    expect(sim.getAccounting().totalLockedDeposits).toBe(DEPOSIT);
    expect(sim.getAccounting().totalLockedStakes).toBe(STAKE);
    sim.advance(86400);
    sim.handBack(HOLDER, OWNER, 'kit', URL, HOLD_REPORT); check();
    sim.fileClaim(OWNER, 'kit', 0b11110, URL, OWN_REPORT); check();
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0b10000, '', ''); check();
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'not_damaged', 'not_damaged'])); check();
    sim.settleLoan(OWNER, 'kit'); check();
    expect(sim.getAccounting().totalLockedDeposits).toBe(0n);
    expect(sim.getAccounting().totalLockedStakes).toBe(0n);
    sim.withdrawCredit(OWNER); check();
    sim.withdrawCredit(HOLDER); check();
    expect(sim.getAccounting().contractBalance).toBe(0n);
    expect(sim.totalWithdrawn(OWNER) + sim.totalWithdrawn(HOLDER)).toBe(STAKE + DEPOSIT);
    expect(() => sim.withdrawCredit(OWNER)).toThrow('No available credit');
  });

  it('randomised walk keeps the books balanced', () => {
    let seed = 42;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let round = 0; round < 60; round += 1) {
      const sim = new HandbackSim(T0);
      sim.depositCredit(OWNER, STAKE * 3n);
      sim.depositCredit(HOLDER, DEPOSIT * 2n);
      const attempts: (() => unknown)[] = [
        () => sim.openLoan(OWNER, { loanId: 'a', holder: HOLDER, title: 't', summary: 's', inventoryUrl: URL, inventoryHash: INV, itemCount: 5, capsText: CAPS.join(','), deposit: DEPOSIT, stake: STAKE, acceptBy: sim.now() + 3600, returnBy: sim.now() + 90000, claimWindow: 3600, respondWindow: 3600 }),
        () => sim.cancelOffer(OWNER, 'a'),
        () => sim.expireOffer(OWNER, 'a'),
        () => sim.acceptLoan(HOLDER, OWNER, 'a', INV),
        () => sim.handBack(HOLDER, OWNER, 'a', rnd() < 0.5 ? URL : '', rnd() < 0.5 ? HOLD_REPORT : ''),
        () => sim.releaseLoan(OWNER, 'a'),
        () => sim.fileClaim(OWNER, 'a', 1 + Math.floor(rnd() * 31), URL, OWN_REPORT),
        () => sim.respondToClaim(HOLDER, OWNER, 'a', Math.floor(rnd() * 32), '', ''),
        () => sim.withdrawClaim(OWNER, 'a'),
        () => sim.reviewClaim(rnd() < 0.5 ? OWNER : HOLDER, OWNER, 'a', (snap) => {
          const roll = rnd();
          if (roll < 0.15) return { kind: 'failure', reason: 'owner_unavailable' };
          if (roll < 0.25) return { kind: 'evidence_issue', party: rnd() < 0.5 ? 'owner' : 'holder', reason: 'hash_mismatch' };
          const items = snap.disputed.map(() => (['damaged', 'not_damaged', 'unclear'] as const)[Math.floor(rnd() * 3)]);
          return analysis(items, { confidence: 60 + Math.floor(rnd() * 40), ownerInstructionAttempt: rnd() < 0.1 ? 'yes' : 'no' });
        }),
        () => sim.settleLoan(OWNER, 'a'),
        () => sim.advance(Math.floor(rnd() * 30000)),
        () => sim.withdrawCredit(rnd() < 0.5 ? OWNER : HOLDER),
      ];
      for (let step = 0; step < 40; step += 1) {
        try {
          attempts[Math.floor(rnd() * attempts.length)]();
        } catch (e) {
          if (!(e instanceof ContractError)) throw e;
        }
        const a = sim.getAccounting();
        expect(total(sim)).toBe(a.contractBalance);
      }
    }
  });
});

describe('UI guard logic agrees with the simulator', () => {
  it('actionsFor enables exactly what the simulator accepts at each step', () => {
    const sim = setup({ holderReport: true });
    const view = () => ({ loan: sim.getLoan(OWNER, 'kit'), claim: sim.getClaim(OWNER, 'kit') });
    const enabled = (account: string) => { const v = view(); return actionsFor(v.loan, v.claim, account, sim.now()).filter((a) => a.enabled).map((a) => a.id).sort(); };
    expect(enabled(OWNER)).toEqual(['file_claim', 'release_loan'].sort());
    expect(enabled(STRANGER)).toEqual([]);
    sim.fileClaim(OWNER, 'kit', 0b110, URL, OWN_REPORT);
    expect(enabled(HOLDER)).toEqual(['respond_to_claim']);
    expect(enabled(OWNER)).toEqual(['withdraw_claim']);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0, '', '');
    expect(enabled(OWNER)).toEqual(['review_claim', 'withdraw_claim']);
    expect(enabled(HOLDER)).toEqual(['review_claim']);
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'not_damaged']));
    expect(enabled(OWNER)).toEqual(['settle_loan', 'withdraw_claim'].filter((x) => x !== 'withdraw_claim'));
    sim.settleLoan(OWNER, 'kit');
    expect(enabled(OWNER)).toEqual([]);
  });

  it('projectSettlement matches the settled loan', () => {
    const sim = setup({ holderReport: true });
    sim.fileClaim(OWNER, 'kit', 0b11110, URL, OWN_REPORT);
    sim.respondToClaim(HOLDER, OWNER, 'kit', 0b10000, '', '');
    sim.reviewClaim(OWNER, OWNER, 'kit', () => analysis(['damaged', 'not_damaged', 'not_damaged']));
    const before = sim.getLoan(OWNER, 'kit');
    const claim = sim.getClaim(OWNER, 'kit');
    const projected = projectSettlement(before, claim.acceptedMask | claim.ruledMask);
    sim.settleLoan(OWNER, 'kit');
    const after = sim.getLoan(OWNER, 'kit');
    expect(projected.deducted).toBe(after.deductedWei);
    expect(projected.toHolder).toBe(after.returnedWei);
  });
});
