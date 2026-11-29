/** Typed view of what get_loan / get_claim / get_info / get_accounting return, plus the state logic that mirrors the contract's own guards. */
import { maskToItems, sumCaps } from './format';

export type LoanStatus = 'offered' | 'active' | 'claimed' | 'settled' | 'cancelled';

export interface Loan {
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
  depositWei: bigint;
  stakeWei: bigint;
  createdAt: number;
  acceptBy: number;
  returnBy: number;
  claimWindow: number;
  respondWindow: number;
  claimBy: number;
  status: LoanStatus;
  settlement: string;
  acceptedAt: number;
  returnedAt: number;
  holderReportUrl: string;
  holderReportHash: string;
  claimed: boolean;
  deductedMask: number;
  deductedWei: bigint;
  returnedWei: bigint;
  stakeForfeitedWei: bigint;
  settledAt: number;
}

export interface Claim {
  status: string;
  claimedAt: number;
  claimedMask: number;
  claimedItems: number[];
  ownerReportUrl: string;
  ownerReportHash: string;
  acceptedMask: number;
  disputedMask: number;
  disputedItems: number[];
  respondedAt: number;
  respondBy: number;
  reviewStart: number;
  reviewBy: number;
  reviewCalls: number;
  attempts: number;
  retryAt: number;
  ownerMisses: number;
  holderMisses: number;
  ruling: string;
  ruledMask: number;
  confidence: number;
  ownerInstructionAttempt: string;
  holderInstructionAttempt: string;
  rationale: string;
  reason: string;
}

export interface Info {
  name: string;
  version: string;
  minDepositWei: bigint;
  minStakeWei: bigint;
  minItemCapWei: bigint;
  maxItems: number;
  minimumConfidence: number;
  minWindowSeconds: number;
  maxClaimWindowSeconds: number;
  maxRespondWindowSeconds: number;
  reviewWindowSeconds: number;
  maxReviewCalls: number;
  maxSemanticAssessments: number;
  retryCooldownSeconds: number;
  maxRetryCooldownSeconds: number;
  ownerUnavailableLimit: number;
  holderUnavailableLimit: number;
  policies: Record<string, string>;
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

/** Defaults mirror the constants compiled into contracts/handback.py v0.1.0; get_info overrides them at runtime. */
export const DEFAULT_LIMITS = {
  minDepositWei: 10n ** 15n,
  minStakeWei: 10n ** 14n,
  minItemCapWei: 10n ** 13n,
  maxItems: 8,
  minWindowSeconds: 120,
  maxAcceptHorizon: 30 * 86400,
  maxLoanTerm: 90 * 86400,
  maxClaimWindowSeconds: 14 * 86400,
  maxRespondWindowSeconds: 7 * 86400,
  reviewWindowSeconds: 3 * 86400,
  maxReviewCalls: 8,
  maxSemanticAssessments: 3,
  minimumConfidence: 80,
};

type Raw = Record<string, unknown>;

const num = (v: unknown): number => {
  if (typeof v === 'number') return v;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return 0;
};
const big = (v: unknown): bigint => {
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return BigInt(Math.trunc(v));
  if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return BigInt(v.trim());
  return 0n;
};
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function parseLoan(raw: Raw): Loan {
  const caps = Array.isArray(raw.caps) ? raw.caps.map(big) : [];
  return {
    loanId: str(raw.loan_id),
    owner: str(raw.owner),
    holder: str(raw.holder),
    title: str(raw.title),
    summary: str(raw.summary),
    inventoryUrl: str(raw.inventory_url),
    inventoryHash: str(raw.inventory_hash),
    itemCount: num(raw.item_count),
    caps,
    capsTotal: big(raw.caps_total),
    depositWei: big(raw.deposit_wei),
    stakeWei: big(raw.stake_wei),
    createdAt: num(raw.created_at),
    acceptBy: num(raw.accept_by),
    returnBy: num(raw.return_by),
    claimWindow: num(raw.claim_window),
    respondWindow: num(raw.respond_window),
    claimBy: num(raw.claim_by),
    status: str(raw.status) as LoanStatus,
    settlement: str(raw.settlement),
    acceptedAt: num(raw.accepted_at),
    returnedAt: num(raw.returned_at),
    holderReportUrl: str(raw.holder_report_url),
    holderReportHash: str(raw.holder_report_hash),
    claimed: raw.claimed === true,
    deductedMask: num(raw.deducted_mask),
    deductedWei: big(raw.deducted_wei),
    returnedWei: big(raw.returned_wei),
    stakeForfeitedWei: big(raw.stake_forfeited_wei),
    settledAt: num(raw.settled_at),
  };
}

export function parseClaim(raw: Raw): Claim {
  const items = (v: unknown) => (Array.isArray(v) ? v.map(num) : []);
  return {
    status: str(raw.status),
    claimedAt: num(raw.claimed_at),
    claimedMask: num(raw.claimed_mask),
    claimedItems: items(raw.claimed_items),
    ownerReportUrl: str(raw.owner_report_url),
    ownerReportHash: str(raw.owner_report_hash),
    acceptedMask: num(raw.accepted_mask),
    disputedMask: num(raw.disputed_mask),
    disputedItems: items(raw.disputed_items),
    respondedAt: num(raw.responded_at),
    respondBy: num(raw.respond_by),
    reviewStart: num(raw.review_start),
    reviewBy: num(raw.review_by),
    reviewCalls: num(raw.review_calls),
    attempts: num(raw.attempts),
    retryAt: num(raw.retry_at),
    ownerMisses: num(raw.owner_misses),
    holderMisses: num(raw.holder_misses),
    ruling: str(raw.ruling),
    ruledMask: num(raw.ruled_mask),
    confidence: num(raw.confidence),
    ownerInstructionAttempt: str(raw.owner_instruction_attempt),
    holderInstructionAttempt: str(raw.holder_instruction_attempt),
    rationale: str(raw.rationale),
    reason: str(raw.reason),
  };
}

export function parseInfo(raw: Raw): Info {
  const policies: Record<string, string> = {};
  for (const key of ['deduction_rule', 'settlement_model', 'stake_policy', 'burden_of_proof', 'decisive_verdict_policy']) {
    if (typeof raw[key] === 'string') policies[key] = raw[key] as string;
  }
  return {
    name: str(raw.name),
    version: str(raw.version),
    minDepositWei: big(raw.min_deposit_wei),
    minStakeWei: big(raw.min_stake_wei),
    minItemCapWei: big(raw.min_item_cap_wei),
    maxItems: num(raw.max_items),
    minimumConfidence: num(raw.minimum_confidence),
    minWindowSeconds: num(raw.min_window_seconds),
    maxClaimWindowSeconds: num(raw.max_claim_window_seconds),
    maxRespondWindowSeconds: num(raw.max_respond_window_seconds),
    reviewWindowSeconds: num(raw.review_window_seconds),
    maxReviewCalls: num(raw.max_review_calls_per_claim),
    maxSemanticAssessments: num(raw.max_semantic_assessments_per_claim),
    retryCooldownSeconds: num(raw.retry_cooldown_seconds),
    maxRetryCooldownSeconds: num(raw.max_retry_cooldown_seconds),
    ownerUnavailableLimit: num(raw.owner_unavailable_limit),
    holderUnavailableLimit: num(raw.holder_unavailable_limit),
    policies,
  };
}

export function parseAccounting(raw: Raw): Accounting {
  return {
    totalCredits: big(raw.total_credits),
    totalLockedDeposits: big(raw.total_locked_deposits),
    totalLockedStakes: big(raw.total_locked_stakes),
    accountedLiabilities: big(raw.accounted_liabilities),
    contractBalance: big(raw.contract_balance),
    unallocatedBalance: big(raw.unallocated_balance),
    balanceShortfall: big(raw.balance_shortfall),
    solvent: raw.solvent === true,
  };
}

// ----------------------------------------------------------------------------- labels

export type Tone = 'neutral' | 'cobalt' | 'ok' | 'bad' | 'warn' | 'brass';

export const STATUS_META: Record<LoanStatus, { label: string; tone: Tone; blurb: string }> = {
  offered: { label: 'Offered', tone: 'brass', blurb: 'Waiting for the named holder to lock the deposit.' },
  active: { label: 'On loan', tone: 'cobalt', blurb: 'The deposit is locked and the property is out.' },
  claimed: { label: 'Claim open', tone: 'warn', blurb: 'The owner filed a claim; the holder may respond and validators may review.' },
  settled: { label: 'Settled', tone: 'ok', blurb: 'Every wei is credited to the ledger. Withdraw from the Account page.' },
  cancelled: { label: 'Cancelled', tone: 'neutral', blurb: 'The offer ended before anyone accepted it.' },
};

export const RULING_META: Record<string, { label: string; tone: Tone; text: string }> = {
  ruled: { label: 'Ruled by validators', tone: 'ok', text: 'Validators agreed on exactly which disputed items are damaged. Those items are deducted at their agreed caps.' },
  owner_foul: { label: 'Owner steering', tone: 'bad', text: 'The owner\'s documents tried to instruct the reviewer. Every disputed item is voided; the stake is returned.' },
  holder_foul: { label: 'Holder steering', tone: 'bad', text: 'The holder\'s report tried to instruct the reviewer. Every disputed item is deducted.' },
  owner_evidence_tampered: { label: 'Owner evidence mismatch', tone: 'bad', text: 'The owner\'s hosted document does not match its committed hash. Disputed items are void and the owner\'s stake is forfeited to the holder.' },
  holder_evidence_tampered: { label: 'Holder evidence mismatch', tone: 'bad', text: 'The holder\'s hosted report does not match its committed hash. Every disputed item is deducted.' },
  owner_evidence_unavailable: { label: 'Owner evidence unreachable', tone: 'warn', text: 'The owner\'s documents stayed unreachable for four probes. Disputed items are void; the stake is returned.' },
  holder_evidence_unavailable: { label: 'Holder evidence unreachable', tone: 'warn', text: 'The holder\'s report stayed unreachable for four probes. Every disputed item is deducted.' },
  burden_unmet: { label: 'Burden of proof unmet', tone: 'neutral', text: 'No decisive finding before the budget or the review window ran out, so nothing is deducted for the disputed items.' },
  claim_withdrawn: { label: 'Claim withdrawn', tone: 'neutral', text: 'The owner gave up the disputed items. Only items the holder accepted are deducted.' },
};

const SETTLEMENT_TEXT: Record<string, string> = {
  offer_cancelled: 'The owner cancelled the offer; the stake went back to the owner\'s credit.',
  offer_expired: 'Nobody accepted in time; the stake went back to the owner\'s credit.',
  released_by_owner: 'The owner released the deposit early.',
  no_claim_deposit_returned: 'No claim arrived before the claim window closed; the whole deposit went back to the holder.',
  claim_accepted_by_holder: 'The holder accepted every claimed item, so nothing needed review.',
};

export function settlementText(settlement: string): string {
  if (!settlement) return '';
  if (SETTLEMENT_TEXT[settlement]) return SETTLEMENT_TEXT[settlement];
  if (settlement.startsWith('review_')) {
    const ruling = settlement.slice('review_'.length);
    return RULING_META[ruling]?.text ?? `Settled after review (${ruling}).`;
  }
  return settlement.replace(/_/g, ' ');
}

const REASON_TEXT: Record<string, string> = {
  owner_unavailable: 'An owner document could not be fetched (strike against the owner side).',
  holder_unavailable: 'The holder report could not be fetched (strike against the holder side).',
  observation_failure: 'A transient observation or model failure; nobody is blamed and the call is charged to the budget.',
  consensus_execution_failure: 'Validators could not complete the review round; try again after the cooldown.',
  invalid_consensus_result: 'Validators returned an invalid result; try again after the cooldown.',
  'owner:hash_mismatch': 'The owner\'s hosted bytes do not match the committed SHA-256.',
  'owner:empty_artifact': 'The owner\'s document is empty.',
  'owner:artifact_too_large': 'The owner\'s document exceeds 30,000 bytes.',
  'owner:invalid_utf8': 'The owner\'s document is not valid UTF-8.',
  'holder:hash_mismatch': 'The holder\'s hosted bytes do not match the committed SHA-256.',
  'holder:empty_artifact': 'The holder\'s report is empty.',
  'holder:artifact_too_large': 'The holder\'s report exceeds 30,000 bytes.',
  'holder:invalid_utf8': 'The holder\'s report is not valid UTF-8.',
};
export const reasonText = (reason: string) => (reason ? (REASON_TEXT[reason] ?? reason) : '');

// ----------------------------------------------------------------------------- state logic

export type Role = 'owner' | 'holder' | 'visitor';

export function roleOf(loan: Loan, account?: string | null): Role {
  if (!account) return 'visitor';
  const a = account.toLowerCase();
  if (a === loan.owner.toLowerCase()) return 'owner';
  if (a === loan.holder.toLowerCase()) return 'holder';
  return 'visitor';
}

export function reviewExhausted(claim: Claim, limits = DEFAULT_LIMITS): boolean {
  return claim.reviewCalls >= limits.maxReviewCalls || claim.attempts >= limits.maxSemanticAssessments;
}

export type ActionId =
  | 'accept_loan'
  | 'cancel_offer'
  | 'expire_offer'
  | 'hand_back'
  | 'release_loan'
  | 'file_claim'
  | 'respond_to_claim'
  | 'withdraw_claim'
  | 'review_claim'
  | 'settle_loan';

export interface ActionState {
  id: ActionId;
  label: string;
  /** Who the contract lets call it. */
  who: string;
  /** The contract would accept it right now for the connected account. */
  enabled: boolean;
  /** Why it is disabled (or a note when enabled). */
  note: string;
  primary?: boolean;
  tone?: 'default' | 'danger';
}

/**
 * Every guard here is copied from contracts/handback.py. The UI uses it to show what is possible; the
 * contract (and the pre-flight simulation before signing) remains the authority.
 */
export function actionsFor(loan: Loan, claim: Claim | null, account: string | null | undefined, now: number, limits = DEFAULT_LIMITS): ActionState[] {
  const role = roleOf(loan, account);
  const out: ActionState[] = [];
  const connected = !!account;
  const gate = (allowed: boolean, who: string, whenOk: boolean, whenNot: string): { enabled: boolean; note: string } => {
    if (!connected) return { enabled: false, note: 'Connect a wallet first.' };
    if (!allowed) return { enabled: false, note: `Only ${who} can do this.` };
    if (!whenOk) return { enabled: false, note: whenNot };
    return { enabled: true, note: '' };
  };

  if (loan.status === 'offered') {
    out.push({
      id: 'accept_loan', label: 'Accept & lock deposit', who: 'the named holder', primary: true,
      ...gate(role === 'holder', 'the named holder', now < loan.acceptBy, 'The acceptance deadline has passed.'),
    });
    out.push({
      id: 'cancel_offer', label: 'Cancel offer', who: 'the owner', tone: 'danger',
      ...gate(role === 'owner', 'the owner', true, ''),
    });
    out.push({
      id: 'expire_offer', label: 'Expire offer', who: 'anyone',
      enabled: now >= loan.acceptBy, note: now >= loan.acceptBy ? 'Returns the owner\'s stake to their credit.' : 'Available once the acceptance deadline has passed.',
    });
  }

  if (loan.status === 'active') {
    const due = loan.returnedAt > 0 || now >= loan.returnBy;
    const claimOpen = now < loan.claimBy;
    out.push({
      id: 'hand_back', label: 'Hand back', who: 'the holder', primary: role === 'holder' && loan.returnedAt === 0,
      ...gate(role === 'holder', 'the holder', loan.returnedAt === 0 && now < loan.returnBy + loan.claimWindow,
        loan.returnedAt > 0 ? 'The return is already recorded.' : 'The return window is over.'),
    });
    out.push({
      id: 'release_loan', label: 'Release deposit', who: 'the owner',
      ...gate(role === 'owner', 'the owner', due, 'Not due back yet — wait for the hand-back or the due date.'),
    });
    out.push({
      id: 'file_claim', label: 'File a claim', who: 'the owner', primary: role === 'owner' && due && claimOpen,
      ...gate(role === 'owner', 'the owner', due && claimOpen, !due ? 'Not due back yet.' : 'The claim window is over.'),
    });
    out.push({
      id: 'settle_loan', label: 'Settle (no claim)', who: 'anyone',
      enabled: now >= loan.claimBy, note: now >= loan.claimBy ? 'Credits the whole deposit to the holder.' : 'Available after the claim window closes.',
    });
  }

  if (loan.status === 'claimed' && claim) {
    const disputed = claim.disputedMask !== 0;
    const ruled = claim.ruling !== '';
    const reviewOpen = claim.reviewStart > 0 && now >= claim.reviewStart && now < claim.reviewBy;
    const exhausted = reviewExhausted(claim, limits);
    out.push({
      id: 'respond_to_claim', label: 'Respond to claim', who: 'the holder', primary: role === 'holder' && claim.respondedAt === 0 && now < claim.respondBy,
      ...gate(role === 'holder', 'the holder', claim.respondedAt === 0 && now < claim.respondBy,
        claim.respondedAt > 0 ? 'You already responded.' : 'The response window is over.'),
    });
    out.push({
      id: 'withdraw_claim', label: 'Withdraw claim', who: 'the owner', tone: 'danger',
      ...gate(role === 'owner', 'the owner', !ruled, 'The claim was already ruled.'),
    });
    let reviewNote = '';
    if (!disputed) reviewNote = 'Nothing is disputed.';
    else if (ruled) reviewNote = 'The claim was already ruled; a decisive verdict is final.';
    else if (!reviewOpen) reviewNote = now < claim.reviewStart ? 'The review window opens after the response (or when the response window ends).' : 'The review window is over; settle the claim.';
    else if (exhausted) reviewNote = 'The review budget is exhausted; settle the claim.';
    else if (now < claim.retryAt) reviewNote = 'Cooldown active after the last review attempt.';
    out.push({
      id: 'review_claim', label: 'Request validator review', who: 'the owner or the holder',
      primary: (role === 'owner' || role === 'holder') && disputed && reviewOpen && !ruled && !exhausted && now >= claim.retryAt,
      ...(!connected ? { enabled: false, note: 'Connect a wallet first.' }
        : role === 'visitor' ? { enabled: false, note: 'Only the owner or the holder can request a review.' }
        : reviewNote ? { enabled: false, note: reviewNote } : { enabled: true, note: '' }),
    });
    const canSettle = disputed && (ruled || exhausted || now >= claim.reviewBy);
    out.push({
      id: 'settle_loan', label: 'Settle claim', who: 'anyone', primary: canSettle,
      enabled: canSettle,
      note: canSettle ? 'Pays out by crediting the ledger.' : !disputed ? 'Nothing is disputed.' : 'Available once a ruling exists, the review budget is spent, or the review window ends.',
    });
  }
  return out;
}

/** What each side would receive if exactly the items in `deductedMask` were deducted. Mirrors Handback._settle. */
export function projectSettlement(loan: Loan, deductedMask: number, ownerStakeForfeited = false) {
  const deducted = sumCaps(loan.caps, deductedMask);
  const forfeited = ownerStakeForfeited ? loan.stakeWei : 0n;
  return {
    deducted,
    toOwner: deducted + loan.stakeWei - forfeited,
    toHolder: loan.depositWei - deducted + forfeited,
    deductedItems: maskToItems(deductedMask),
  };
}

export type Stage = 'offered' | 'accepted' | 'returned' | 'claimed' | 'responded' | 'ruled' | 'settled';

export interface TimelineStep {
  id: Stage;
  label: string;
  state: 'done' | 'current' | 'todo' | 'skipped';
  detail?: string;
}

export function timelineOf(loan: Loan, claim: Claim | null): TimelineStep[] {
  const cancelled = loan.status === 'cancelled';
  const accepted = loan.acceptedAt > 0;
  const returned = loan.returnedAt > 0;
  const claimed = loan.claimed;
  const responded = !!claim && claim.respondedAt > 0;
  const ruled = !!claim && claim.ruling !== '';
  const settled = loan.status === 'settled';
  const steps: TimelineStep[] = [
    { id: 'offered', label: 'Offered', state: 'done' },
    { id: 'accepted', label: 'Deposit locked', state: accepted ? 'done' : cancelled ? 'skipped' : 'current' },
    { id: 'returned', label: 'Handed back', state: returned ? 'done' : accepted && !settled ? 'current' : settled && accepted ? 'skipped' : 'todo' },
    { id: 'claimed', label: 'Claim filed', state: claimed ? 'done' : settled || cancelled ? 'skipped' : 'todo' },
    { id: 'responded', label: 'Holder responded', state: responded ? 'done' : claimed && !settled ? 'current' : 'todo' },
    { id: 'ruled', label: 'Validators ruled', state: ruled ? 'done' : claimed && !settled ? 'todo' : 'skipped' },
    { id: 'settled', label: 'Settled', state: settled ? 'done' : cancelled ? 'skipped' : 'todo' },
  ];
  // The first non-done, non-skipped step is the current one.
  let currentSet = false;
  for (const step of steps) {
    if (step.state === 'done' || step.state === 'skipped') continue;
    if (!currentSet && !settled && !cancelled) {
      step.state = 'current';
      currentSet = true;
    } else step.state = 'todo';
  }
  return steps;
}
