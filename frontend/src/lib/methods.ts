/**
 * Single source of truth for the contract's public surface as the frontend uses it.
 * tests/abi.test.ts checks every entry against artifacts/handback.abi.json, so a drifting
 * contract breaks the build instead of the UI.
 */
export type Caller = 'anyone' | 'owner' | 'holder' | 'owner or holder' | 'sender';
export type MethodKind = 'view' | 'write' | 'payable';
export type ParamType = 'string' | 'int';

export interface ParamSpec {
  name: string;
  type: ParamType;
  desc: string;
}

export interface MethodSpec {
  name: string;
  kind: MethodKind;
  caller: Caller;
  params: ParamSpec[];
  returns: string;
  summary: string;
  /** Where in the app this is used. */
  group: 'ledger' | 'offer' | 'return' | 'claim' | 'review' | 'settle' | 'views';
}

const OWNER = { name: 'owner_text', type: 'string', desc: 'Address of the loan owner (the account that opened the loan).' } as const;
const LOAN = { name: 'loan_id', type: 'string', desc: 'Loan id chosen by the owner: 1–64 characters, letters, digits, dot, dash or underscore, starting with a letter or digit.' } as const;

export const METHODS: MethodSpec[] = [
  {
    name: 'deposit_credit',
    kind: 'payable',
    caller: 'anyone',
    group: 'ledger',
    params: [],
    returns: 'int (wei credited)',
    summary: 'Send GEN with the call; it is recorded as credit that belongs only to the sender. Stakes and deposits are paid from this credit.',
  },
  {
    name: 'withdraw_credit',
    kind: 'write',
    caller: 'sender',
    group: 'ledger',
    params: [],
    returns: 'null',
    summary: 'Zeroes the caller\'s whole available credit and emits one native transfer of that amount back to the caller.',
  },
  {
    name: 'open_loan',
    kind: 'write',
    caller: 'owner',
    group: 'offer',
    params: [
      { name: 'loan_id', type: 'string', desc: LOAN.desc },
      { name: 'holder_text', type: 'string', desc: 'Address of the only account that may accept the loan.' },
      { name: 'title_text', type: 'string', desc: 'Short title, at most 120 characters.' },
      { name: 'summary_text', type: 'string', desc: 'Summary of what is lent, at most 600 characters.' },
      { name: 'inventory_url_text', type: 'string', desc: 'Public HTTPS URL of the inventory document (no port, fragment, credentials, IP literal or local host).' },
      { name: 'inventory_hash_text', type: 'string', desc: '0x-prefixed lowercase SHA-256 of the exact inventory bytes.' },
      { name: 'item_count', type: 'int', desc: 'Number of inventory items, 1 to 8.' },
      { name: 'caps_text', type: 'string', desc: 'Comma-separated per-item deduction caps in wei, one per item, each at least 10^13, summing to at most the deposit.' },
      { name: 'deposit_wei', type: 'int', desc: 'Deposit the holder must lock, in wei (minimum 10^15).' },
      { name: 'stake_wei', type: 'int', desc: 'Owner stake locked from the owner\'s credit, in wei (minimum 10^14).' },
      { name: 'accept_by', type: 'int', desc: 'Unix time by which the holder must accept (2 minutes to 30 days from now).' },
      { name: 'return_by', type: 'int', desc: 'Unix time the property is due back (2 minutes to 90 days after accept_by).' },
      { name: 'claim_window', type: 'int', desc: 'Seconds the owner has to claim after the return (120 s to 14 days).' },
      { name: 'respond_window', type: 'int', desc: 'Seconds the holder has to respond to a claim (120 s to 7 days).' },
    ],
    returns: 'string (loan key, "owner:loan_id")',
    summary: 'Opens an offer: commits the inventory hash and the per-item caps, and locks the owner\'s stake from credit.',
  },
  {
    name: 'cancel_offer',
    kind: 'write',
    caller: 'owner',
    group: 'offer',
    params: [LOAN],
    returns: 'null',
    summary: 'Owner-only while the offer is still unaccepted; returns the stake to the owner\'s credit.',
  },
  {
    name: 'expire_offer',
    kind: 'write',
    caller: 'anyone',
    group: 'offer',
    params: [OWNER, LOAN],
    returns: 'null',
    summary: 'Permissionless once accept_by has passed on an unaccepted offer; returns the stake to the owner\'s credit.',
  },
  {
    name: 'accept_loan',
    kind: 'write',
    caller: 'holder',
    group: 'offer',
    params: [OWNER, LOAN, { name: 'inventory_hash_text', type: 'string', desc: 'The inventory SHA-256, quoted back to prove the holder saw what was committed.' }],
    returns: 'null',
    summary: 'The named holder locks the deposit from credit and the terms become immutable.',
  },
  {
    name: 'hand_back',
    kind: 'write',
    caller: 'holder',
    group: 'return',
    params: [
      OWNER,
      LOAN,
      { name: 'report_url_text', type: 'string', desc: 'Public HTTPS URL of the holder\'s condition report, or empty for no report.' },
      { name: 'report_hash_text', type: 'string', desc: 'SHA-256 of that report, or empty. URL and hash must be both set or both empty.' },
    ],
    returns: 'null',
    summary: 'The holder declares the return and may commit its own condition report at that moment.',
  },
  {
    name: 'release_loan',
    kind: 'write',
    caller: 'owner',
    group: 'return',
    params: [LOAN],
    returns: 'null',
    summary: 'The owner confirms the property is fine and frees the whole deposit early.',
  },
  {
    name: 'file_claim',
    kind: 'write',
    caller: 'owner',
    group: 'claim',
    params: [
      LOAN,
      { name: 'claimed_mask', type: 'int', desc: 'Bit n-1 claims item In (item I1 is bit 0). At least one bit, none above item_count.' },
      { name: 'report_url_text', type: 'string', desc: 'Public HTTPS URL of the owner\'s inspection report.' },
      { name: 'report_hash_text', type: 'string', desc: 'SHA-256 of that report.' },
    ],
    returns: 'null',
    summary: 'The owner claims damaged or missing items, backed by a hash-committed report.',
  },
  {
    name: 'respond_to_claim',
    kind: 'write',
    caller: 'holder',
    group: 'claim',
    params: [
      OWNER,
      LOAN,
      { name: 'accepted_mask', type: 'int', desc: 'Items of the claim the holder accepts on the spot (0 accepts none). Must be a subset of the claim.' },
      { name: 'report_url_text', type: 'string', desc: 'Optional holder report, only allowed if none was committed at hand-back.' },
      { name: 'report_hash_text', type: 'string', desc: 'SHA-256 of that report, or empty.' },
    ],
    returns: 'null',
    summary: 'The holder answers the claim once: accepted items are deducted immediately, the rest stays disputed.',
  },
  {
    name: 'withdraw_claim',
    kind: 'write',
    caller: 'owner',
    group: 'claim',
    params: [LOAN],
    returns: 'null',
    summary: 'The owner gives up every disputed item before any ruling; items the holder accepted still stand.',
  },
  {
    name: 'review_claim',
    kind: 'write',
    caller: 'owner or holder',
    group: 'review',
    params: [OWNER, LOAN],
    returns: 'null',
    summary: 'Asks validators to read the committed documents and classify only the disputed items.',
  },
  {
    name: 'settle_loan',
    kind: 'write',
    caller: 'anyone',
    group: 'settle',
    params: [OWNER, LOAN],
    returns: 'null',
    summary: 'Pays out by crediting the ledger once the deadline logic allows it. No transfer is emitted.',
  },
  {
    name: 'get_loan',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [OWNER, LOAN],
    returns: 'dict',
    summary: 'The loan\'s terms, status, deadlines and settlement amounts.',
  },
  {
    name: 'get_claim',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [OWNER, LOAN],
    returns: 'dict',
    summary: 'Claim, response and review state: masks, deadlines, review budget, ruling and rationale.',
  },
  {
    name: 'get_available_credit',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [{ name: 'owner_text', type: 'string', desc: 'Address whose ledger credit to read.' }],
    returns: 'int (wei)',
    summary: 'Credit an address can spend on stakes and deposits or withdraw.',
  },
  {
    name: 'get_accounting',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [],
    returns: 'dict',
    summary: 'The liability invariant: credits + locked deposits + locked stakes against the contract balance.',
  },
  {
    name: 'get_loan_count',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [],
    returns: 'int',
    summary: 'How many loans have ever been opened.',
  },
  {
    name: 'get_loan_ref',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [{ name: 'index', type: 'int', desc: 'Zero-based position in the order loans were opened.' }],
    returns: 'dict {owner, loan_id}',
    summary: 'Resolves an index to the owner address and loan id.',
  },
  {
    name: 'get_info',
    kind: 'view',
    caller: 'anyone',
    group: 'views',
    params: [],
    returns: 'dict',
    summary: 'Version, limits, thresholds and the human-readable policies compiled into the contract.',
  },
];

export const METHOD_BY_NAME: Record<string, MethodSpec> = Object.fromEntries(METHODS.map((m) => [m.name, m]));
export const WRITE_METHODS = METHODS.filter((m) => m.kind !== 'view');
export const VIEW_METHODS = METHODS.filter((m) => m.kind === 'view');
