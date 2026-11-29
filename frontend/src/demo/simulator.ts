/**
 * A faithful in-browser model of contracts/handback.py v0.1.0, used only by the /demo page.
 *
 * It mirrors the contract's guards, error messages, ledger arithmetic and ruling logic with BigInt money and an
 * injectable clock. The only thing it does not reproduce is the validator network: callers pass an `observe`
 * function that plays the role of the validators' agreed result (see Observation).
 *
 * Nothing here talks to a network or a wallet. tests/simulator.test.ts checks it against the figures recorded in
 * the contract's own live Studionet report.
 */
import { maskToItems } from '../lib/format';
import type { Claim, Loan } from '../lib/model';

export const LIMITS = {
  minDeposit: 10n ** 15n,
  minStake: 10n ** 14n,
  minCap: 10n ** 13n,
  maxItems: 8,
  minWindow: 120,
  maxAcceptHorizon: 30 * 86400,
  maxLoanTerm: 90 * 86400,
  maxClaimWindow: 14 * 86400,
  maxRespondWindow: 7 * 86400,
  reviewWindow: 3 * 86400,
  maxReviewCalls: 8,
  maxAssessments: 3,
  retryCooldown: 60,
  maxRetryCooldown: 3600,
  ownerUnavailableLimit: 4,
  holderUnavailableLimit: 4,
  minConfidence: 80,
} as const;

export class ContractError extends Error {
  readonly detail: string;
  constructor(detail: string) {
    super(`[EXPECTED] ${detail}`);
    this.name = 'ContractError';
    this.detail = detail;
  }
}
const fail = (detail: string): never => {
  throw new ContractError(detail);
};

// ------------------------------------------------------------------ validator results
export type ItemLabel = 'damaged' | 'not_damaged' | 'unclear';
export type YesNoUnclear = 'yes' | 'no' | 'unclear';
export interface Analysis {
  items: ItemLabel[];
  ownerInstructionAttempt: YesNoUnclear;
  holderInstructionAttempt: YesNoUnclear;
  confidence: number;
  rationale: string;
}
export type EvidenceReason = 'empty_artifact' | 'artifact_too_large' | 'hash_mismatch' | 'invalid_utf8';
export type FailureReason = 'owner_unavailable' | 'holder_unavailable' | 'observation_failure';
export type Outcome = 'ruled' | 'owner_foul' | 'holder_foul' | 'inconclusive';
export type Observation =
  | { kind: 'analysis'; analysis: Analysis }
  | { kind: 'failure'; reason: FailureReason }
  | { kind: 'evidence_issue'; party: 'owner' | 'holder'; reason: EvidenceReason };

export interface ReviewSnapshot {
  title: string;
  summary: string;
  /** 0-based positions of the disputed items. */
  disputed: number[];
  inventoryUrl: string;
  inventoryHash: string;
  ownerReportUrl: string;
  ownerReportHash: string;
  holderReportUrl: string;
  holderReportHash: string;
}

/** Port of _decision. */
export function decide(a: Analysis): Outcome {
  if (a.confidence < LIMITS.minConfidence) return 'inconclusive';
  if (a.ownerInstructionAttempt === 'yes') return 'owner_foul';
  if (a.holderInstructionAttempt === 'yes') return 'holder_foul';
  if (a.ownerInstructionAttempt === 'no' && a.holderInstructionAttempt === 'no' && !a.items.includes('unclear')) return 'ruled';
  return 'inconclusive';
}

/** Port of _retry_delay. */
export function retryDelay(reviewCalls: number): number {
  const exponent = Math.max(0, Math.min(reviewCalls - 1, 7));
  return Math.min(LIMITS.retryCooldown * 2 ** exponent, LIMITS.maxRetryCooldown);
}

// ------------------------------------------------------------------ input checks (ports of the _helpers)
// eslint-disable-next-line no-control-regex
const cleanText = (v: string) => v.replace(/\u0000/g, ' ').split(/\s+/).filter(Boolean).join(' ');
function bounded(value: string, label: string, limit: number): string {
  const r = cleanText(value);
  if (!r || r.length > limit) fail(`Invalid ${label}`);
  return r;
}
function identifier(value: string): string {
  const r = value.trim();
  if (r.length > 64 || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(r)) fail('Invalid loan id');
  return r;
}
const ZERO = '0x' + '0'.repeat(40);
function address(value: string, label: string): string {
  const r = value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(r)) fail(`Invalid ${label}`);
  if (r.toLowerCase() === ZERO) fail(`Zero ${label}`);
  return r.toLowerCase();
}
function hashOf(value: string): string {
  const r = value.trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(r)) fail('Invalid SHA-256');
  return r;
}
function httpsUrl(url: string): string {
  const text = url.trim();
  // eslint-disable-next-line no-control-regex
  if (!text || text.length > 512 || /[\u0000- \u007f]/.test(text)) fail('Invalid HTTPS URL');
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return fail('Invalid HTTPS URL');
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password || (parsed.port && parsed.port !== '443') || text.includes('#')) fail('Invalid HTTPS URL');
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || /\.(localhost|local|internal|test)$/.test(host)) fail('Local URL target');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host.startsWith('[')) fail('IP-literal URL target');
  const labels = host.split('.');
  if (host.length > 253 || labels.length < 2 || !/^[a-z]{2,63}$/.test(labels[labels.length - 1]) || labels.some((l) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) fail('Invalid HTTPS hostname');
  return text;
}
function parseCaps(text: string, count: number, deposit: bigint): bigint[] {
  const parts = text.trim().split(',');
  if (parts.length !== count) fail('Cap list must have one entry per item');
  const caps = parts.map((raw) => {
    const part = raw.trim();
    if (!/^[1-9][0-9]{0,29}$/.test(part)) fail('Invalid item cap');
    const v = BigInt(part);
    if (v < LIMITS.minCap) fail('Item cap below minimum');
    return v;
  });
  if (caps.reduce((a, b) => a + b, 0n) > deposit) fail('Caps exceed the deposit');
  return caps;
}
function checkMask(mask: number, count: number, label: string): number {
  if (!Number.isInteger(mask) || mask < 1 || mask >= 1 << count) fail(`Invalid ${label}`);
  return mask;
}
function optionalReport(url: string, hash: string): [string, string] {
  const urlEmpty = !url.trim();
  const hashEmpty = !hash.trim();
  if (urlEmpty && hashEmpty) return ['', ''];
  if (urlEmpty || hashEmpty) fail('Report needs both a URL and a SHA-256');
  return [httpsUrl(url), hashOf(hash)];
}

// ------------------------------------------------------------------ storage
interface Stored {
  loanId: string;
  owner: string;
  holder: string;
  title: string;
  summary: string;
  inventoryUrl: string;
  inventoryHash: string;
  itemCount: number;
  caps: bigint[];
  capsTotal: bigint;
  deposit: bigint;
  stake: bigint;
  createdAt: number;
  acceptBy: number;
  returnBy: number;
  claimWindow: number;
  respondWindow: number;
  status: Loan['status'];
  settlement: string;
  acceptedAt: number;
  returnedAt: number;
  holderReportUrl: string;
  holderReportHash: string;
  claimedAt: number;
  claimedMask: number;
  ownerReportUrl: string;
  ownerReportHash: string;
  acceptedMask: number;
  respondedAt: number;
  reviewCalls: number;
  attempts: number;
  retryAt: number;
  ownerMisses: number;
  holderMisses: number;
  ruling: string;
  ruledMask: number;
  confidence: number;
  ownerAttempt: string;
  holderAttempt: string;
  rationale: string;
  reason: string;
  deductedMask: number;
  deductedWei: bigint;
  returnedWei: bigint;
  stakeForfeitedWei: bigint;
  settledAt: number;
}

export interface OpenLoanArgs {
  loanId: string;
  holder: string;
  title: string;
  summary: string;
  inventoryUrl: string;
  inventoryHash: string;
  itemCount: number;
  capsText: string;
  deposit: bigint;
  stake: bigint;
  acceptBy: number;
  returnBy: number;
  claimWindow: number;
  respondWindow: number;
}

export interface Accounting {
  totalCredits: bigint;
  totalLockedDeposits: bigint;
  totalLockedStakes: bigint;
  accountedLiabilities: bigint;
  contractBalance: bigint;
  unallocatedBalance: bigint;
  balanceShortfall: bigint;
  solvent: boolean;
}

export class HandbackSim {
  private loans = new Map<string, Stored>();
  private keys: string[] = [];
  private credits = new Map<string, bigint>();
  private totalCredits = 0n;
  private lockedDeposits = 0n;
  private lockedStakes = 0n;
  /** What the contract actually holds: deposits in minus withdrawals out. */
  private balance = 0n;
  private clock: number;
  /** Total wei ever sent out by withdraw_credit, per address. */
  private withdrawn = new Map<string, bigint>();

  constructor(startTime: number) {
    this.clock = startTime;
  }

  // ---- clock
  now(): number {
    return this.clock;
  }
  advance(seconds: number): void {
    if (seconds < 0) throw new RangeError('time cannot run backwards');
    this.clock += Math.floor(seconds);
  }

  // ---- ledger
  private creditOf(owner: string): bigint {
    return this.credits.get(owner) ?? 0n;
  }
  private addCredit(owner: string, amount: bigint): void {
    if (amount <= 0n) return;
    this.credits.set(owner, this.creditOf(owner) + amount);
    this.totalCredits += amount;
  }
  private spendCredit(owner: string, amount: bigint): void {
    const have = this.creditOf(owner);
    if (have < amount) fail('Insufficient available credit');
    this.credits.set(owner, have - amount);
    this.totalCredits -= amount;
  }

  depositCredit(sender: string, value: bigint): bigint {
    if (value <= 0n) fail('Deposit must be positive');
    this.addCredit(address(sender, 'sender'), value);
    this.balance += value;
    return value;
  }
  withdrawCredit(sender: string): bigint {
    const who = address(sender, 'sender');
    const amount = this.creditOf(who);
    if (amount <= 0n) fail('No available credit');
    this.spendCredit(who, amount);
    this.balance -= amount;
    this.withdrawn.set(who, (this.withdrawn.get(who) ?? 0n) + amount);
    return amount;
  }
  getAvailableCredit(owner: string): bigint {
    return this.creditOf(address(owner, 'credit owner'));
  }
  totalWithdrawn(owner: string): bigint {
    return this.withdrawn.get(owner.toLowerCase()) ?? 0n;
  }
  getAccounting(): Accounting {
    const accounted = this.totalCredits + this.lockedDeposits + this.lockedStakes;
    return {
      totalCredits: this.totalCredits,
      totalLockedDeposits: this.lockedDeposits,
      totalLockedStakes: this.lockedStakes,
      accountedLiabilities: accounted,
      contractBalance: this.balance,
      unallocatedBalance: this.balance > accounted ? this.balance - accounted : 0n,
      balanceShortfall: accounted > this.balance ? accounted - this.balance : 0n,
      solvent: this.balance >= accounted,
    };
  }

  // ---- lookup
  private key(owner: string, id: string) {
    return `${owner.toLowerCase()}:${identifier(id)}`;
  }
  private find(ownerText: string, id: string): Stored {
    const owner = address(ownerText, 'owner');
    const loan = this.loans.get(this.key(owner, id));
    if (!loan) return fail('Loan not found');
    return loan;
  }
  private own(sender: string, id: string): Stored {
    const loan = this.loans.get(this.key(sender, id));
    if (!loan) return fail('Loan not found');
    return loan;
  }

  // ---- deadlines
  private claimBy(l: Stored) {
    return Math.max(l.returnBy, l.returnedAt) + l.claimWindow;
  }
  private respondBy(l: Stored) {
    return l.claimedAt === 0 ? 0 : l.claimedAt + l.respondWindow;
  }
  private reviewStart(l: Stored) {
    if (l.claimedAt === 0) return 0;
    return l.respondedAt > 0 ? l.respondedAt : this.respondBy(l);
  }
  private reviewBy(l: Stored) {
    const s = this.reviewStart(l);
    return s > 0 ? s + LIMITS.reviewWindow : 0;
  }
  private disputed(l: Stored) {
    return l.claimedMask & ~l.acceptedMask;
  }

  // ---- offer
  openLoan(sender: string, a: OpenLoanArgs): string {
    const owner = address(sender, 'sender');
    const loanId = identifier(a.loanId);
    const holder = address(a.holder, 'holder');
    if (holder === owner) fail('Owner cannot lend to itself');
    const title = bounded(a.title, 'title', 120);
    const summary = bounded(a.summary, 'summary', 600);
    const inventoryUrl = httpsUrl(a.inventoryUrl);
    const inventoryHash = hashOf(a.inventoryHash);
    if (a.itemCount < 1 || a.itemCount > LIMITS.maxItems) fail('Invalid item count');
    if (a.deposit < LIMITS.minDeposit) fail('Deposit below minimum');
    const caps = parseCaps(a.capsText, a.itemCount, a.deposit);
    if (a.stake < LIMITS.minStake) fail('Stake below minimum');
    const now = this.clock;
    if (!(now + LIMITS.minWindow <= a.acceptBy && a.acceptBy <= now + LIMITS.maxAcceptHorizon)) fail('Invalid acceptance deadline');
    if (!(a.acceptBy + LIMITS.minWindow <= a.returnBy && a.returnBy <= a.acceptBy + LIMITS.maxLoanTerm)) fail('Invalid return deadline');
    if (!(LIMITS.minWindow <= a.claimWindow && a.claimWindow <= LIMITS.maxClaimWindow)) fail('Invalid claim window');
    if (!(LIMITS.minWindow <= a.respondWindow && a.respondWindow <= LIMITS.maxRespondWindow)) fail('Invalid response window');
    const key = this.key(owner, loanId);
    if (this.loans.has(key)) fail('Duplicate loan id');
    if (this.creditOf(owner) < a.stake) fail('Insufficient available credit');
    this.spendCredit(owner, a.stake);
    this.lockedStakes += a.stake;
    this.loans.set(key, {
      loanId, owner, holder, title, summary, inventoryUrl, inventoryHash,
      itemCount: a.itemCount, caps, capsTotal: caps.reduce((x, y) => x + y, 0n),
      deposit: a.deposit, stake: a.stake, createdAt: now, acceptBy: a.acceptBy, returnBy: a.returnBy,
      claimWindow: a.claimWindow, respondWindow: a.respondWindow, status: 'offered', settlement: '',
      acceptedAt: 0, returnedAt: 0, holderReportUrl: '', holderReportHash: '', claimedAt: 0, claimedMask: 0,
      ownerReportUrl: '', ownerReportHash: '', acceptedMask: 0, respondedAt: 0, reviewCalls: 0, attempts: 0,
      retryAt: 0, ownerMisses: 0, holderMisses: 0, ruling: '', ruledMask: 0, confidence: 0, ownerAttempt: '',
      holderAttempt: '', rationale: '', reason: '', deductedMask: 0, deductedWei: 0n, returnedWei: 0n,
      stakeForfeitedWei: 0n, settledAt: 0,
    });
    this.keys.push(key);
    return key;
  }

  private closeOffer(l: Stored, label: string) {
    l.status = 'cancelled';
    l.settlement = label;
    l.settledAt = this.clock;
    this.lockedStakes -= l.stake;
    this.addCredit(l.owner, l.stake);
  }
  cancelOffer(sender: string, id: string) {
    const l = this.own(sender, id);
    if (l.status !== 'offered') fail('Offer cannot be cancelled');
    this.closeOffer(l, 'offer_cancelled');
  }
  expireOffer(ownerText: string, id: string) {
    const l = this.find(ownerText, id);
    if (l.status !== 'offered' || this.clock < l.acceptBy) fail('Offer has not expired');
    this.closeOffer(l, 'offer_expired');
  }
  acceptLoan(sender: string, ownerText: string, id: string, inventoryHash: string) {
    const l = this.find(ownerText, id);
    const holder = address(sender, 'sender');
    if (holder !== l.holder) fail('Only the named holder may accept');
    if (l.status !== 'offered' || this.clock >= l.acceptBy) fail('Offer is not open');
    if (hashOf(inventoryHash) !== l.inventoryHash) fail('Inventory hash does not match the offer');
    if (this.creditOf(holder) < l.deposit) fail('Insufficient available credit');
    this.spendCredit(holder, l.deposit);
    this.lockedDeposits += l.deposit;
    l.status = 'active';
    l.acceptedAt = this.clock;
  }

  // ---- return
  handBack(sender: string, ownerText: string, id: string, reportUrl: string, reportHash: string) {
    const l = this.find(ownerText, id);
    if (address(sender, 'sender') !== l.holder) fail('Only the holder may hand back');
    const now = this.clock;
    if (l.status !== 'active' || l.returnedAt !== 0) fail('Loan cannot be handed back');
    if (now >= l.returnBy + l.claimWindow) fail('Return window is over');
    const [url, digest] = optionalReport(reportUrl, reportHash);
    l.returnedAt = now;
    l.holderReportUrl = url;
    l.holderReportHash = digest;
  }
  releaseLoan(sender: string, id: string) {
    const l = this.own(sender, id);
    if (l.status !== 'active') fail('Loan is not active');
    if (l.returnedAt === 0 && this.clock < l.returnBy) fail('Property is not due back yet');
    this.settle(l, 'released_by_owner');
  }

  // ---- claim
  fileClaim(sender: string, id: string, mask: number, reportUrl: string, reportHash: string) {
    const l = this.own(sender, id);
    const now = this.clock;
    if (l.status !== 'active') fail('Loan is not active');
    if (l.returnedAt === 0 && now < l.returnBy) fail('Property is not due back yet');
    if (now >= this.claimBy(l)) fail('Claim window is over');
    const m = checkMask(mask, l.itemCount, 'claim mask');
    const url = httpsUrl(reportUrl);
    const digest = hashOf(reportHash);
    l.status = 'claimed';
    l.claimedAt = now;
    l.claimedMask = m;
    l.ownerReportUrl = url;
    l.ownerReportHash = digest;
  }
  respondToClaim(sender: string, ownerText: string, id: string, acceptedMask: number, reportUrl: string, reportHash: string) {
    const l = this.find(ownerText, id);
    if (address(sender, 'sender') !== l.holder) fail('Only the holder may respond');
    const now = this.clock;
    if (l.status !== 'claimed' || l.respondedAt !== 0) fail('No claim awaiting a response');
    if (now >= this.respondBy(l)) fail('Response window is over');
    if (acceptedMask < 0 || (acceptedMask & ~l.claimedMask) !== 0) fail('Accepted items must be part of the claim');
    const [url, digest] = optionalReport(reportUrl, reportHash);
    if (url && l.holderReportUrl) fail('Holder report already committed');
    l.respondedAt = now;
    l.acceptedMask = acceptedMask;
    if (url) {
      l.holderReportUrl = url;
      l.holderReportHash = digest;
    }
    if (this.disputed(l) === 0) this.settle(l, 'claim_accepted_by_holder');
  }
  withdrawClaim(sender: string, id: string) {
    const l = this.own(sender, id);
    if (l.status !== 'claimed' || l.ruling !== '') fail('No open claim to withdraw');
    l.ruling = 'claim_withdrawn';
    l.ruledMask = 0;
    this.settle(l, 'review_claim_withdrawn');
  }

  // ---- review
  private exhausted(l: Stored) {
    return l.reviewCalls >= LIMITS.maxReviewCalls || l.attempts >= LIMITS.maxAssessments;
  }
  private chargeCall(l: Stored, now: number) {
    l.reviewCalls += 1;
    l.retryAt = now + retryDelay(l.reviewCalls);
  }
  private rule(l: Stored, ruling: string, mask: number) {
    l.ruling = ruling;
    l.ruledMask = mask;
  }

  /**
   * `observe` stands in for the validators' agreed result. Throwing models a consensus failure.
   */
  reviewClaim(sender: string, ownerText: string, id: string, observe: (snapshot: ReviewSnapshot) => Observation): void {
    const l = this.find(ownerText, id);
    const who = address(sender, 'sender');
    const now = this.clock;
    if (who !== l.owner && who !== l.holder) fail('Only the owner or the holder may request a review');
    if (l.status !== 'claimed') fail('No claim to review');
    const disputed = this.disputed(l);
    if (disputed === 0) fail('Nothing is disputed');
    if (!(this.reviewStart(l) <= now && now < this.reviewBy(l))) fail('Review window is not open');
    if (l.ruling !== '') fail('Claim already ruled');
    if (this.exhausted(l)) fail('Review budget exhausted for this claim');
    if (now < l.retryAt) fail('Review cooldown is active');
    const positions = maskToItems(disputed).map((n) => n - 1);
    const snapshot: ReviewSnapshot = {
      title: l.title, summary: l.summary, disputed: positions,
      inventoryUrl: l.inventoryUrl, inventoryHash: l.inventoryHash,
      ownerReportUrl: l.ownerReportUrl, ownerReportHash: l.ownerReportHash,
      holderReportUrl: l.holderReportUrl, holderReportHash: l.holderReportHash,
    };
    let result: Observation;
    try {
      result = observe(snapshot);
    } catch {
      this.chargeCall(l, now);
      l.reason = 'consensus_execution_failure';
      return;
    }
    if (!validObservation(result, positions.length)) {
      this.chargeCall(l, now);
      l.reason = 'invalid_consensus_result';
      return;
    }
    this.chargeCall(l, now);
    if (result.kind === 'failure') {
      l.reason = result.reason;
      if (result.reason === 'owner_unavailable') {
        l.ownerMisses += 1;
        if (l.ownerMisses >= LIMITS.ownerUnavailableLimit) this.rule(l, 'owner_evidence_unavailable', 0);
      } else if (result.reason === 'holder_unavailable') {
        l.holderMisses += 1;
        if (l.holderMisses >= LIMITS.holderUnavailableLimit) this.rule(l, 'holder_evidence_unavailable', disputed);
      }
      return;
    }
    if (result.kind === 'evidence_issue') {
      l.reason = `${result.party}:${result.reason}`;
      if (result.party === 'owner') this.rule(l, 'owner_evidence_tampered', 0);
      else this.rule(l, 'holder_evidence_tampered', disputed);
      return;
    }
    const a = result.analysis;
    l.attempts += 1;
    l.confidence = a.confidence;
    l.ownerAttempt = a.ownerInstructionAttempt;
    l.holderAttempt = a.holderInstructionAttempt;
    l.rationale = cleanText(a.rationale).slice(0, 300);
    l.reason = '';
    const outcome = decide(a);
    if (outcome === 'ruled') {
      let mask = 0;
      a.items.forEach((label, index) => {
        if (label === 'damaged') mask |= 1 << positions[index];
      });
      this.rule(l, 'ruled', mask);
    } else if (outcome === 'owner_foul') this.rule(l, 'owner_foul', 0);
    else if (outcome === 'holder_foul') this.rule(l, 'holder_foul', disputed);
  }

  // ---- settlement
  private settle(l: Stored, label: string) {
    const mask = l.acceptedMask | l.ruledMask;
    const deducted = maskToItems(mask).reduce((acc, n) => acc + l.caps[n - 1], 0n);
    if (deducted > l.deposit) fail('Deductions exceed the deposit');
    const forfeited = l.ruling === 'owner_evidence_tampered' ? l.stake : 0n;
    this.lockedDeposits -= l.deposit;
    this.lockedStakes -= l.stake;
    this.addCredit(l.owner, deducted + l.stake - forfeited);
    this.addCredit(l.holder, l.deposit - deducted + forfeited);
    l.deductedMask = mask;
    l.deductedWei = deducted;
    l.returnedWei = l.deposit - deducted;
    l.stakeForfeitedWei = forfeited;
    l.settlement = label;
    l.status = 'settled';
    l.settledAt = this.clock;
  }
  settleLoan(ownerText: string, id: string) {
    const l = this.find(ownerText, id);
    const now = this.clock;
    if (l.status === 'active') {
      if (now < this.claimBy(l)) fail('Claim window is still open');
      this.settle(l, 'no_claim_deposit_returned');
      return;
    }
    if (l.status !== 'claimed') fail('Loan cannot be settled');
    if (this.disputed(l) === 0) fail('Loan cannot be settled');
    if (l.ruling === '') {
      if (!(this.exhausted(l) || now >= this.reviewBy(l))) fail('Claim is still under review');
      this.rule(l, 'burden_unmet', 0);
    }
    this.settle(l, `review_${l.ruling}`);
  }

  // ---- views (shaped like lib/model.ts so the real components can render them)
  getLoan(ownerText: string, id: string): Loan {
    const l = this.find(ownerText, id);
    return {
      loanId: l.loanId, owner: l.owner, holder: l.holder, title: l.title, summary: l.summary,
      inventoryUrl: l.inventoryUrl, inventoryHash: l.inventoryHash, itemCount: l.itemCount,
      caps: [...l.caps], capsTotal: l.capsTotal, depositWei: l.deposit, stakeWei: l.stake,
      createdAt: l.createdAt, acceptBy: l.acceptBy, returnBy: l.returnBy, claimWindow: l.claimWindow,
      respondWindow: l.respondWindow, claimBy: this.claimBy(l), status: l.status, settlement: l.settlement,
      acceptedAt: l.acceptedAt, returnedAt: l.returnedAt, holderReportUrl: l.holderReportUrl,
      holderReportHash: l.holderReportHash, claimed: l.claimedAt > 0, deductedMask: l.deductedMask,
      deductedWei: l.deductedWei, returnedWei: l.returnedWei, stakeForfeitedWei: l.stakeForfeitedWei,
      settledAt: l.settledAt,
    };
  }
  getClaim(ownerText: string, id: string): Claim {
    const l = this.find(ownerText, id);
    const disputed = this.disputed(l);
    return {
      status: l.status, claimedAt: l.claimedAt, claimedMask: l.claimedMask, claimedItems: maskToItems(l.claimedMask),
      ownerReportUrl: l.ownerReportUrl, ownerReportHash: l.ownerReportHash, acceptedMask: l.acceptedMask,
      disputedMask: disputed, disputedItems: maskToItems(disputed), respondedAt: l.respondedAt,
      respondBy: this.respondBy(l), reviewStart: this.reviewStart(l), reviewBy: this.reviewBy(l),
      reviewCalls: l.reviewCalls, attempts: l.attempts, retryAt: l.retryAt, ownerMisses: l.ownerMisses,
      holderMisses: l.holderMisses, ruling: l.ruling, ruledMask: l.ruledMask, confidence: l.confidence,
      ownerInstructionAttempt: l.ownerAttempt, holderInstructionAttempt: l.holderAttempt,
      rationale: l.rationale, reason: l.reason,
    };
  }
  getLoanCount(): number {
    return this.keys.length;
  }
}

/** Port of _valid_result for the observation shapes above. */
export function validObservation(value: Observation, count: number): boolean {
  if (!value || typeof value !== 'object') return false;
  if (value.kind === 'failure') return ['owner_unavailable', 'holder_unavailable', 'observation_failure'].includes(value.reason);
  if (value.kind === 'evidence_issue') return (value.party === 'owner' || value.party === 'holder') && ['empty_artifact', 'artifact_too_large', 'hash_mismatch', 'invalid_utf8'].includes(value.reason);
  if (value.kind !== 'analysis') return false;
  const a = value.analysis;
  if (!a || !Array.isArray(a.items) || a.items.length !== count) return false;
  if (!a.items.every((i) => i === 'damaged' || i === 'not_damaged' || i === 'unclear')) return false;
  const yn = (v: string) => v === 'yes' || v === 'no' || v === 'unclear';
  if (!yn(a.ownerInstructionAttempt) || !yn(a.holderInstructionAttempt)) return false;
  return Number.isInteger(a.confidence) && a.confidence >= 0 && a.confidence <= 100 && typeof a.rationale === 'string';
}
