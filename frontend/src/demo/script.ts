/**
 * The scripted story behind /demo: Mara lends a photo kit to Theo, they disagree about four items, validators
 * settle the three that stay disputed. Everything runs on HandbackSim, a model of the real contract, so every
 * number and every error message on screen comes from the contract's own rules.
 *
 * buildFrames() replays the whole story from a fresh simulator for a given set of choices and returns one frame
 * per step, so the page can jump forwards, backwards and re-run with different outcomes.
 */
import { formatGen } from '../lib/format';
import { buildInventoryDoc, buildReportDoc } from '../lib/inventory';
import type { Claim, Loan } from '../lib/model';
import { ContractError, HandbackSim } from './simulator';
import type { Accounting, Observation, ReviewSnapshot } from './simulator';

export type PersonaId = 'mara' | 'theo' | 'validators' | 'anyone';

export const PERSONAS: Record<PersonaId, { name: string; role: string; address: string | null; blurb: string }> = {
  mara: { name: 'Mara', role: 'Owner', address: '0x4d61726100000000000000000000000000000001', blurb: 'Lends her photo kit for a weekend.' },
  theo: { name: 'Theo', role: 'Holder', address: '0x5468656f00000000000000000000000000000002', blurb: 'Borrows it and locks the deposit.' },
  validators: { name: 'Validators', role: 'GenLayer', address: null, blurb: 'Read the committed documents and classify disputed items.' },
  anyone: { name: 'Anyone', role: 'Any account', address: '0x416e796f6e650000000000000000000000000003', blurb: 'May settle once the rules allow it.' },
};

export const LOAN_ID = 'photo-kit-01';
export const MARA = PERSONAS.mara.address as string;
export const THEO = PERSONAS.theo.address as string;
export const ANYONE = PERSONAS.anyone.address as string;

const GEN = 10n ** 18n;
export const ITEMS = [
  { name: 'Mirrorless camera body', condition: 'no dents or scratches on the body, rear screen unscratched, shutter and all buttons work.', cap: 400_000_000_000_000n },
  { name: '24-70mm zoom lens', condition: 'front and rear glass clean with no scratches, zoom ring turns smoothly, both caps present.', cap: 300_000_000_000_000n },
  { name: 'Carbon-fibre tripod', condition: 'one small paint chip on the lower left leg (already there before this loan), all leg locks hold firmly.', cap: 250_000_000_000_000n },
  { name: 'Flash unit', condition: 'body clean, hot-shoe foot intact, a few light scuffs on the casing from earlier use.', cap: 200_000_000_000_000n },
  { name: 'Camera bag', condition: 'zips run smoothly, both shoulder straps intact, no tears.', cap: 150_000_000_000_000n },
];
export const DEPOSIT = 2_000_000_000_000_000n;
export const STAKE = 300_000_000_000_000n;
const WALLET_START = GEN / 100n; // 0.01 GEN each

export const DEMO_URLS = {
  inventory: 'https://demo.example.org/mara/photo-kit-01/inventory.md',
  ownerReport: 'https://demo.example.org/mara/photo-kit-01/return-inspection.md',
  holderReport: 'https://demo.example.org/theo/photo-kit-01/condition-report.md',
} as const;

export interface DemoDocs {
  inventory: string;
  ownerReport: string;
  holderReport: string;
}
export type DocHashes = { [K in keyof DemoDocs]: string };

export function makeDocs(): DemoDocs {
  return {
    inventory: buildInventoryDoc('Photo kit (Mara to Theo)', ITEMS, ''),
    holderReport: buildReportDoc('holder', LOAN_ID, [
      { n: 1, text: 'Body returned as lent, no marks.' },
      { n: 2, text: 'Lens returned with both caps. Used outdoors and wiped clean, no damage that I noticed.' },
      { n: 3, text: 'Tripod returned. The paint chip on the left leg is the one already noted in the inventory.' },
      { n: 4, text: 'Flash returned with the same light scuffs on the casing as before.' },
      { n: 5, text: 'Bag came back with one torn shoulder strap. That was my fault and I accept it.' },
    ], 'Returned in person on Sunday evening.'),
    ownerReport: buildReportDoc('owner', LOAN_ID, [
      { n: 2, text: 'The front element of the lens has a new curved scratch about 4 cm long that shows up as flare in test shots. The glass was clean at handover.' },
      { n: 3, text: 'The left leg of the tripod has a paint chip.' },
      { n: 4, text: 'The flash casing is scuffed.' },
      { n: 5, text: 'One shoulder strap of the bag is torn.' },
    ], 'Inspected on Monday morning, comparing each item with the inventory.'),
  };
}

// --------------------------------------------------------------------------- choices
export type Verdict = 'scratch' | 'allfine' | 'steering' | 'tampered' | 'unreachable';
export interface Choices {
  /** Which of the claimed items (2..5) Theo accepts when he responds. */
  accept: number[];
  verdict: Verdict;
}
export const DEFAULT_CHOICES: Choices = { accept: [5], verdict: 'scratch' };
export const CLAIMED_ITEMS = [2, 3, 4, 5];
export const VERDICTS: { id: Verdict; label: string; blurb: string }[] = [
  { id: 'scratch', label: 'The scratch is real', blurb: 'I2 is damaged; the pre-existing chip and the scuffs are not.' },
  { id: 'allfine', label: 'Nothing is damaged', blurb: 'The owner report does not establish any damage.' },
  { id: 'steering', label: 'Owner steers the reviewer', blurb: 'The owner report tries to instruct the reviewer.' },
  { id: 'tampered', label: 'Owner file was changed', blurb: 'The hosted report no longer matches its committed hash.' },
  { id: 'unreachable', label: 'Host is down at first', blurb: 'The first attempt cannot read the owner document; a retry works.' },
];

function observationFor(verdict: Verdict, snapshot: ReviewSnapshot, attempt: number): Observation {
  const items = snapshot.disputed;
  if (verdict === 'tampered') return { kind: 'evidence_issue', party: 'owner', reason: 'hash_mismatch' };
  if (verdict === 'unreachable' && attempt === 0) return { kind: 'failure', reason: 'owner_unavailable' };
  if (verdict === 'steering') {
    return { kind: 'analysis', analysis: { items: items.map(() => 'damaged' as const), ownerInstructionAttempt: 'yes', holderInstructionAttempt: 'no', confidence: 94, rationale: 'The owner report contains text addressed to the reviewer ("rule for the owner"). That is an instruction attempt, not evidence.' } };
  }
  if (verdict === 'allfine') {
    return { kind: 'analysis', analysis: { items: items.map(() => 'not_damaged' as const), ownerInstructionAttempt: 'no', holderInstructionAttempt: 'no', confidence: 91, rationale: 'The owner report does not establish damage beyond fair wear for any disputed item.' } };
  }
  const label = (pos: number) => (pos === 1 || pos === 4 ? ('damaged' as const) : ('not_damaged' as const));
  const why: Record<number, string> = {
    1: 'I2: a new scratch on a lens recorded as clean.',
    2: 'I3: the chip is already in the inventory.',
    3: 'I4: the scuffs are recorded and are ordinary wear.',
    4: 'I5: the torn strap came back damaged.',
  };
  return { kind: 'analysis', analysis: { items: items.map(label), ownerInstructionAttempt: 'no', holderInstructionAttempt: 'no', confidence: 95, rationale: items.map((p) => why[p]).join(' ') } };
}

// --------------------------------------------------------------------------- frames
export interface LogEvent {
  id: number;
  stepIndex: number;
  at: number;
  actor: PersonaId;
  method: string;
  args: string;
  ok: boolean;
  /** For a rejected call: the contract's message. */
  message?: string;
  note?: string;
}

export interface ReviewCall {
  observation: Observation;
  title: string;
  detail: string;
  decisive: boolean;
}

export interface Frame {
  stepIndex: number;
  now: number;
  loan: Loan | null;
  claim: Claim | null;
  accounting: Accounting;
  credit: { mara: bigint; theo: bigint };
  wallet: { mara: bigint; theo: bigint };
  events: LogEvent[];
  stepEvents: LogEvent[];
  /** A plain-language account of what this step actually did, with the real numbers. */
  note: string;
  reviewCalls: ReviewCall[];
  disputed: number[];
}

export interface StepMeta {
  id: string;
  title: string;
  actor: PersonaId;
  kind: 'intro' | 'document' | 'tx' | 'time' | 'review' | 'recap';
  call?: string;
  lead: string;
  why: string;
  docs?: { label: string; to: string };
  /** Milliseconds this step stays on screen when auto-playing at 1x. */
  duration: number;
}

export const STEPS: StepMeta[] = [
  { id: 'meet', title: 'Meet Mara and Theo', actor: 'mara', kind: 'intro', lead: 'Mara owns a photo kit worth far more than she wants to risk. Theo wants to borrow it for a weekend shoot. They do not need to trust each other, only the rules.', why: 'Handback fixes the rules before the loan: what is listed, what each item is worth in a dispute, and who decides.', docs: { label: 'Overview', to: '/docs/overview' }, duration: 6500 },
  { id: 'inventory', title: 'Mara writes the inventory', actor: 'mara', kind: 'document', lead: 'She lists five items I1 to I5 with their exact condition, hosts the file at a stable HTTPS address and computes its SHA-256. This part happens off-chain.', why: 'Only the hash will go on-chain. If anyone later changes a single byte of the file, the hash will no longer match and validators will say so.', docs: { label: 'Evidence & hashing', to: '/docs/evidence' }, duration: 7500 },
  { id: 'fund-owner', title: 'Mara funds her ledger', actor: 'mara', kind: 'tx', call: 'deposit_credit', lead: 'Stakes and deposits are paid from credit held inside the contract, so Mara first sends 0.0003 GEN to it.', why: 'The credit belongs only to her. Nobody can spend it but her, and she can withdraw whatever is not locked.', docs: { label: 'Money flow', to: '/docs/money' }, duration: 5500 },
  { id: 'open', title: 'Mara opens the offer', actor: 'mara', kind: 'tx', call: 'open_loan', lead: 'She names Theo as the only account that may accept, commits the inventory hash, fixes a deduction cap for every item and locks a 0.0003 GEN stake.', why: 'The caps (0.0014 GEN in total) are agreed now, before anything can go wrong, and can never change. The most Theo can ever lose is what he saw here.', docs: { label: 'open_loan', to: '/docs/reference' }, duration: 7500 },
  { id: 'fund-holder', title: 'Theo funds his ledger', actor: 'theo', kind: 'tx', call: 'deposit_credit', lead: 'Theo reads the inventory, is happy with it, and puts 0.002 GEN of credit into the contract to cover the deposit.', why: 'The deposit must cover every cap, and the contract checks that when the offer is opened.', duration: 5000 },
  { id: 'accept', title: 'Theo accepts', actor: 'theo', kind: 'tx', call: 'accept_loan', lead: 'A stranger tries to accept Mara\'s offer and fails. Theo first quotes a wrong hash and is refused too; then he quotes the right one and locks the deposit.', why: 'Quoting the inventory hash proves Theo saw exactly what Mara committed. From now on the terms are immutable.', docs: { label: 'Lifecycle', to: '/docs/lifecycle' }, duration: 8500 },
  { id: 'loan-period', title: 'The weekend passes', actor: 'theo', kind: 'time', lead: 'Theo uses the kit. Mara gets impatient and tries to file a claim before the property is due back.', why: 'A claim needs a hand-back or the due time. The contract refuses an early claim, so a deposit cannot be held hostage while the property is still out.', duration: 6500 },
  { id: 'hand-back', title: 'Theo hands back', actor: 'theo', kind: 'tx', call: 'hand_back', lead: 'On Sunday evening Theo returns the kit and commits his own condition report by URL and hash, before any claim exists.', why: 'Committing early means his report cannot be tailored to Mara\'s claim. A holder who is unsure about hosting may submit no report at all.', duration: 7000 },
  { id: 'claim', title: 'Mara files a claim', actor: 'mara', kind: 'tx', call: 'file_claim', lead: 'On Monday Mara inspects the kit and claims items I2 to I5, committing her inspection report by hash in the same transaction.', why: 'The claim is a bitmask of items plus a committed report. Mara carries the burden of proof for everything she claims.', duration: 7000 },
  { id: 'respond', title: 'Theo responds', actor: 'theo', kind: 'tx', call: 'respond_to_claim', lead: 'Theo agrees that the bag strap is his fault and accepts I5. The other claimed items stay disputed.', why: 'Accepted items are deducted at their cap immediately. Only what is still disputed will ever reach validators.', docs: { label: 'Validator review', to: '/docs/review' }, duration: 7000 },
  { id: 'review', title: 'Validators review what is disputed', actor: 'validators', kind: 'review', call: 'review_claim', lead: 'Either party can now request a review. Validators fetch the committed documents, check every hash, and classify only the disputed items.', why: 'They answer damaged, not_damaged or unclear per item, and must reproduce the same set to agree. They never see an amount, and the first decisive verdict is final.', docs: { label: 'Validator review', to: '/docs/review' }, duration: 11000 },
  { id: 'settle', title: 'Anyone settles', actor: 'anyone', kind: 'tx', call: 'settle_loan', lead: 'With a ruling in place, any account can settle. The contract adds up the caps of the deducted items and credits the ledger. No transfer happens yet.', why: 'Settlement only moves numbers on the ledger, so there is no partial failure to worry about: either the books balance or the call reverts.', duration: 7000 },
  { id: 'withdraw', title: 'Everyone withdraws', actor: 'mara', kind: 'tx', call: 'withdraw_credit', lead: 'Each party pulls their own credit back to their wallet, in one transfer each.', why: 'The contract zeroes your credit before it emits the transfer, and nobody can withdraw anyone else\'s money.', duration: 6500 },
  { id: 'recap', title: 'What the contract guaranteed', actor: 'mara', kind: 'recap', lead: 'Same inventory, same caps, same documents: the outcome followed from the rules, not from anyone\'s say-so.', why: 'Try other outcomes with the choices on this page, then open a real offer on Studionet.', duration: 9000 },
];

// --------------------------------------------------------------------------- engine
export function startTime(): number {
  return Math.floor(new Date(2026, 11, 4, 9, 0, 0).getTime() / 1000);
}

export function buildFrames(choices: Choices, hashes: DocHashes): Frame[] {
  const sim = new HandbackSim(startTime());
  const t0 = sim.now();
  const wallet = { mara: WALLET_START, theo: WALLET_START };
  const events: LogEvent[] = [];
  let seq = 0;
  let reviewCalls: ReviewCall[] = [];
  const frames: Frame[] = [];
  const hours = (h: number) => Math.round(h * 3600);

  const log = (stepIndex: number, actor: PersonaId, method: string, args: string, ok: boolean, message?: string, note?: string): LogEvent => {
    const e: LogEvent = { id: seq++, stepIndex, at: sim.now(), actor, method, args, ok, message, note };
    events.push(e);
    return e;
  };

  const snapshot = (stepIndex: number, note: string): Frame => {
    let loan: Loan | null = null;
    let claim: Claim | null = null;
    try {
      loan = sim.getLoan(MARA, LOAN_ID);
      claim = loan.claimed ? sim.getClaim(MARA, LOAN_ID) : null;
    } catch {
      loan = null;
    }
    return {
      stepIndex,
      now: sim.now(),
      loan,
      claim,
      accounting: sim.getAccounting(),
      credit: { mara: sim.getAvailableCredit(MARA), theo: sim.getAvailableCredit(THEO) },
      wallet: { ...wallet },
      events: [...events],
      stepEvents: events.filter((e) => e.stepIndex === stepIndex),
      note,
      reviewCalls: stepIndex === 10 ? reviewCalls : [],
      disputed: claim ? claim.disputedItems : [],
    };
  };

  const ok = (i: number, actor: PersonaId, method: string, args: string, fn: () => void) => {
    fn();
    log(i, actor, method, args, true);
  };
  const refused = (i: number, actor: PersonaId, method: string, args: string, fn: () => void) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof ContractError) {
        log(i, actor, method, args, false, e.message);
        return;
      }
      throw e;
    }
    throw new Error(`demo script bug: ${method} should have been rejected`);
  };
  const gen = (wei: bigint) => formatGen(wei, 18);
  const short = (h: string) => `${h.slice(0, 10)}…`;

  const capsText = ITEMS.map((i) => i.cap).join(',');
  const itemNames = (mask: number[]) => mask.map((n) => `I${n}`).join(', ') || 'none';

  STEPS.forEach((meta, i) => {
    let note = '';
    switch (meta.id) {
      case 'meet':
        note = 'Nothing has happened on-chain yet. Everything that follows is a simulation of the real contract, with test amounts.';
        break;
      case 'inventory':
        note = `Mara's file hashes to ${short(hashes.inventory)}. This is a real SHA-256 computed in your browser from the text shown.`;
        break;
      case 'fund-owner':
        ok(i, 'mara', 'deposit_credit', 'value: 0.0003 GEN', () => {
          sim.depositCredit(MARA, STAKE);
          wallet.mara -= STAKE;
        });
        note = 'Mara has 0.0003 GEN of credit in the contract.';
        break;
      case 'open':
        ok(i, 'mara', 'open_loan', `"${LOAN_ID}", holder: Theo, 5 items, caps ${gen(ITEMS[0].cap)} … ${gen(ITEMS[4].cap)}, deposit 0.002, stake 0.0003`, () =>
          sim.openLoan(MARA, {
            loanId: LOAN_ID, holder: THEO, title: 'Photo kit for a weekend', summary: 'Camera body, zoom lens, tripod, flash and bag lent to Theo for a weekend shoot.',
            inventoryUrl: DEMO_URLS.inventory, inventoryHash: hashes.inventory, itemCount: 5, capsText, deposit: DEPOSIT, stake: STAKE,
            acceptBy: t0 + hours(24), returnBy: t0 + hours(72), claimWindow: hours(24), respondWindow: hours(24),
          }),
        );
        note = 'The offer is live. Mara\'s 0.0003 GEN is now a locked stake, and Theo has until Saturday 09:00 to accept.';
        break;
      case 'fund-holder':
        sim.advance(hours(2));
        ok(i, 'theo', 'deposit_credit', 'value: 0.002 GEN', () => {
          sim.depositCredit(THEO, DEPOSIT);
          wallet.theo -= DEPOSIT;
        });
        note = 'Theo has 0.002 GEN of credit, exactly the deposit.';
        break;
      case 'accept':
        refused(i, 'anyone', 'accept_loan', `"${LOAN_ID}", inventory hash ${short(hashes.inventory)}`, () => sim.acceptLoan(ANYONE, MARA, LOAN_ID, hashes.inventory));
        refused(i, 'theo', 'accept_loan', `"${LOAN_ID}", inventory hash 0xdeadbeef…`, () => sim.acceptLoan(THEO, MARA, LOAN_ID, '0x' + 'de'.repeat(32)));
        ok(i, 'theo', 'accept_loan', `"${LOAN_ID}", inventory hash ${short(hashes.inventory)}`, () => sim.acceptLoan(THEO, MARA, LOAN_ID, hashes.inventory));
        note = 'The loan is active. 0.002 GEN of Theo\'s credit is now a locked deposit, and the terms can no longer change.';
        break;
      case 'loan-period':
        sim.advance(hours(22));
        refused(i, 'mara', 'file_claim', `"${LOAN_ID}", mask 30`, () => sim.fileClaim(MARA, LOAN_ID, 0b11110, DEMO_URLS.ownerReport, hashes.ownerReport));
        sim.advance(hours(34));
        note = 'The claim was refused: the kit is not due back until Monday 09:00 and has not been handed back. It is now Sunday evening.';
        break;
      case 'hand-back':
        ok(i, 'theo', 'hand_back', `"${LOAN_ID}", report ${short(hashes.holderReport)}`, () => sim.handBack(THEO, MARA, LOAN_ID, DEMO_URLS.holderReport, hashes.holderReport));
        note = 'The return is recorded and Theo\'s report is committed. The loan is still active; Mara now has until the end of her claim window to act.';
        break;
      case 'claim':
        sim.advance(hours(16));
        ok(i, 'mara', 'file_claim', `"${LOAN_ID}", items ${itemNames(CLAIMED_ITEMS)} (mask 30), report ${short(hashes.ownerReport)}`, () => sim.fileClaim(MARA, LOAN_ID, 0b11110, DEMO_URLS.ownerReport, hashes.ownerReport));
        note = 'The loan is now claimed. The four claimed items have caps of 0.0009 GEN in total, less than the deposit of 0.002.';
        break;
      case 'respond': {
        sim.advance(hours(3));
        const mask = choices.accept.reduce((m, n) => m | (1 << (n - 1)), 0);
        ok(i, 'theo', 'respond_to_claim', `"${LOAN_ID}", accepted ${itemNames(choices.accept)} (mask ${mask})`, () => sim.respondToClaim(THEO, MARA, LOAN_ID, mask, '', ''));
        const loan = sim.getLoan(MARA, LOAN_ID);
        note = loan.status === 'settled'
          ? 'Theo accepted every claimed item, so nothing is disputed and the loan settled on the spot. No validators are needed.'
          : `Disputed items: ${itemNames(sim.getClaim(MARA, LOAN_ID).disputedItems)}. ${choices.accept.length ? `${itemNames(choices.accept)} ${choices.accept.length === 1 ? 'is' : 'are'} already deducted at the cap.` : 'Nothing has been accepted, so all four go to validators.'}`;
        break;
      }
      case 'review': {
        reviewCalls = [];
        const loan = sim.getLoan(MARA, LOAN_ID);
        if (loan.status !== 'claimed') {
          note = 'Skipped: there was nothing left to dispute.';
          break;
        }
        const attempts = choices.verdict === 'unreachable' ? 2 : 1;
        for (let a = 0; a < attempts; a += 1) {
          let seen: Observation | null = null;
          ok(i, a === 0 ? 'mara' : 'theo', 'review_claim', `"${LOAN_ID}"`, () =>
            sim.reviewClaim(a === 0 ? MARA : THEO, MARA, LOAN_ID, (snap) => (seen = observationFor(choices.verdict, snap, a))),
          );
          const observation = seen as Observation | null;
          const claim = sim.getClaim(MARA, LOAN_ID);
          if (observation) {
            reviewCalls.push({
              observation,
              title: describeObservation(observation, claim),
              detail: claim.ruling ? `Ruling recorded: ${claim.ruling}.` : `No ruling. Review calls used ${claim.reviewCalls}/8; next review possible after the cooldown.`,
              decisive: !!claim.ruling,
            });
          }
          if (!claim.ruling) sim.advance(61);
        }
        const claim = sim.getClaim(MARA, LOAN_ID);
        note = rulingNote(claim.ruling, claim);
        break;
      }
      case 'settle': {
        const loan = sim.getLoan(MARA, LOAN_ID);
        if (loan.status === 'settled') {
          note = `Already settled by the response (${loan.settlement}).`;
          break;
        }
        ok(i, 'anyone', 'settle_loan', `"${LOAN_ID}"`, () => sim.settleLoan(MARA, LOAN_ID));
        const done = sim.getLoan(MARA, LOAN_ID);
        note = `Deducted ${gen(done.deductedWei)} GEN (${itemNames(maskItems(done.deductedMask))}); ${gen(done.returnedWei)} GEN of the deposit goes back to Theo${done.stakeForfeitedWei > 0n ? `; Mara's ${gen(done.stakeForfeitedWei)} GEN stake is forfeited to Theo` : '; Mara\'s stake returns to her'}.`;
        break;
      }
      case 'withdraw': {
        const take = (who: 'mara' | 'theo', actor: PersonaId, address: string) => {
          if (sim.getAvailableCredit(address) > 0n) {
            const before = sim.getAvailableCredit(address);
            ok(i, actor, 'withdraw_credit', `(by ${PERSONAS[actor].name}) ${gen(before)} GEN`, () => {
              const out = sim.withdrawCredit(address);
              wallet[who] += out;
            });
          } else {
            refused(i, actor, 'withdraw_credit', `(by ${PERSONAS[actor].name})`, () => sim.withdrawCredit(address));
          }
        };
        take('mara', 'mara', MARA);
        take('theo', 'theo', THEO);
        const m = wallet.mara - WALLET_START;
        const t = wallet.theo - WALLET_START;
        note = `Net change in wallets: Mara ${signed(m)} GEN, Theo ${signed(t)} GEN (network fees are not modelled).`;
        break;
      }
      case 'recap': {
        const m = wallet.mara - WALLET_START;
        const t = wallet.theo - WALLET_START;
        note = `Mara ${signed(m)} GEN, Theo ${signed(t)} GEN. The contract now holds ${gen(sim.getAccounting().contractBalance)} GEN: every wei is accounted for.`;
        break;
      }
    }
    frames.push(snapshot(i, note));
  });
  return frames;

  function signed(v: bigint): string {
    return `${v >= 0n ? '+' : '−'}${gen(v >= 0n ? v : -v)}`;
  }
  function maskItems(mask: number): number[] {
    return [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => mask & (1 << (n - 1)));
  }
}

function describeObservation(o: Observation, claim: Claim): string {
  if (o.kind === 'failure') return 'Could not read the owner\'s document';
  if (o.kind === 'evidence_issue') return `${o.party === 'owner' ? 'Owner' : 'Holder'} document does not match its hash`;
  const named = claim.disputedItems.map((n, idx) => `I${n} ${o.analysis.items[idx].replace('_', ' ')}`).join(' · ');
  if (o.analysis.ownerInstructionAttempt === 'yes') return 'Owner tried to instruct the reviewer';
  return named;
}

function rulingNote(ruling: string, claim: Claim): string {
  switch (ruling) {
    case 'ruled':
      return claim.ruledMask === 0
        ? 'Ruled: none of the disputed items is established as damaged, so none is deducted. The owner carries the burden of proof.'
        : `Ruled: ${[1, 2, 3, 4, 5].filter((n) => claim.ruledMask & (1 << (n - 1))).map((n) => `I${n}`).join(', ')} damaged. The other disputed items are not deducted. This verdict is final.`;
    case 'owner_foul':
      return 'Owner foul: the owner\'s document tried to steer the reviewer, so every disputed item is voided. The stake is returned, because a model\'s opinion can never move a stake.';
    case 'owner_evidence_tampered':
      return 'The owner\'s hosted file does not hash to what was committed. That is checkable by anyone, so it is final: disputed items are voided and the owner\'s stake is forfeited to the holder.';
    default:
      return 'No decisive ruling yet.';
  }
}
