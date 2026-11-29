import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui';
import { METHODS } from '../../lib/methods';
import type { MethodSpec } from '../../lib/methods';
import { DocTable, KindTag } from '../primitives';

interface Detail {
  guards: string[];
  effects: string[];
  notes?: string;
}

/** Per-method behaviour, written from contracts/handback.py v0.1.0. */
const DETAILS: Record<string, Detail> = {
  deposit_credit: {
    guards: ['The sent value must be greater than zero.'],
    effects: ['Credits the sender with the sent amount and returns it.'],
  },
  withdraw_credit: {
    guards: ['The caller must have available credit.'],
    effects: ['Zeroes the caller\'s credit, then emits one transfer of that amount to the caller.'],
    notes: 'Delivery of the transfer is not observable by the contract. Check your wallet balance afterwards.',
  },
  open_loan: {
    guards: [
      'Loan id is 1–64 characters of letters, digits, dot, dash or underscore, starting with a letter or digit, and unused for this owner.',
      'The holder is a valid non-zero address and not the owner.',
      'Title (≤ 120) and summary (≤ 600) are non-empty after whitespace is collapsed.',
      'Inventory URL passes the HTTPS rules; inventory hash is 0x + 64 hex.',
      'Item count 1–8; deposit ≥ 10^15; the cap list has one decimal integer per item, each ≥ 10^13, summing to at most the deposit; stake ≥ 10^14.',
      'accept_by is 2 minutes to 30 days from now; return_by is 2 minutes to 90 days after accept_by; claim window 2 minutes–14 days; response window 2 minutes–7 days.',
      'The owner has at least the stake in available credit.',
    ],
    effects: ['Spends the stake from credit into a locked stake and stores the loan as offered. Returns the loan key.'],
  },
  cancel_offer: {
    guards: ['The loan exists under the caller and is offered.'],
    effects: ['Marks it cancelled and credits the stake back to the owner.'],
  },
  expire_offer: {
    guards: ['The loan is offered and the time is at or after accept_by.'],
    effects: ['Marks it cancelled (offer_expired) and credits the stake back to the owner.'],
    notes: 'Permissionless, so a stale offer never traps a stake.',
  },
  accept_loan: {
    guards: ['The caller is the named holder.', 'The loan is offered and the time is before accept_by.', 'The quoted hash equals the committed inventory hash.', 'The holder has at least the deposit in available credit.'],
    effects: ['Spends the deposit into a locked deposit; the loan becomes active and accepted_at is recorded. Terms are immutable from now on.'],
  },
  hand_back: {
    guards: ['The caller is the holder.', 'The loan is active and has not been handed back.', 'The time is before return_by + claim_window.', 'The report URL and hash are both empty or both valid.'],
    effects: ['Records returned_at and the optional holder report. The state stays active.'],
  },
  release_loan: {
    guards: ['The loan is active.', 'The property was handed back or return_by has passed.'],
    effects: ['Settles at once: the whole deposit to the holder, the stake back to the owner.'],
  },
  file_claim: {
    guards: [
      'The caller is the owner and the loan is active.',
      'The property was handed back or return_by has passed.',
      'The time is before max(return_by, returned_at) + claim_window.',
      'The mask names between 1 and item_count items; the report URL and hash are valid.',
    ],
    effects: ['The loan becomes claimed; claimed_at, the mask and the owner report are recorded.'],
  },
  respond_to_claim: {
    guards: [
      'The caller is the holder; the loan is claimed and has not been responded to.',
      'The time is before claimed_at + respond_window.',
      'The accepted mask is a subset of the claimed mask (zero is allowed).',
      'A report may be given only if the holder has none committed yet; URL and hash are both set or both empty.',
    ],
    effects: ['Records the accepted items and the optional report. If nothing remains disputed the loan settles immediately.'],
  },
  withdraw_claim: {
    guards: ['The caller is the owner; the loan is claimed and has no ruling yet.'],
    effects: ['Records the claim_withdrawn ruling and settles: only items the holder accepted are deducted.'],
  },
  review_claim: {
    guards: [
      'The caller is the owner or the holder.',
      'The loan is claimed with at least one disputed item and no ruling.',
      'The time is inside the review window (response → +3 days).',
      'Fewer than 8 calls and 3 assessments used; no cooldown running.',
    ],
    effects: [
      'Runs the validator review. Every call is charged to the budget and sets a cooldown.',
      'A decisive result records the ruling and the validators\' flags, confidence and rationale; a non-decisive one records only a reason and strike counters.',
    ],
    notes: 'A review can finish successfully without a ruling. Re-read the claim afterwards.',
  },
  settle_loan: {
    guards: [
      'Active: the claim window has ended.',
      'Claimed: items are disputed and either a ruling exists, the budget is exhausted or the review window has ended.',
    ],
    effects: ['Without a ruling it records burden_unmet. Credits deductions + stake to the owner and deposit − deductions to the holder (plus a forfeited stake in one case). Emits no transfer.'],
    notes: 'Permissionless once the guards pass.',
  },
  get_loan: { guards: ['The loan exists.'], effects: ['Returns the stored loan terms, deadlines (including claim_by), settlement totals and the holder report commitment.'] },
  get_claim: { guards: ['The loan exists.'], effects: ['Returns the claim: masks and item lists, owner report, response and review deadlines, budget counters, ruling, flags, confidence, rationale and reason.'] },
  get_available_credit: { guards: ['The address is valid and non-zero.'], effects: ['Returns the address\'s spendable credit in wei.'] },
  get_accounting: { guards: [], effects: ['Returns credits, locked deposits, locked stakes, accounted liabilities, the real balance, any unallocated surplus or shortfall, and a solvency flag.'] },
  get_loan_count: { guards: [], effects: ['Returns how many loans were ever opened.'] },
  get_loan_ref: { guards: ['The index is below the loan count.'], effects: ['Returns the owner and loan id at that position.'] },
  get_info: { guards: [], effects: ['Returns the version, limits and the human-readable policies compiled into the contract.'] },
};

function MethodCard({ m }: { m: MethodSpec }) {
  const d = DETAILS[m.name];
  return (
    <section className="not-prose my-8 rounded-2xl border border-line bg-surface p-5 shadow-card" aria-labelledby={`m-${m.name}`}>
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 id={`m-${m.name}`} className="!m-0 font-mono text-lg font-semibold text-ink">{m.name}</h3>
        <KindTag kind={m.kind} />
        <Badge tone="neutral">caller: {m.caller}</Badge>
      </div>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">{m.summary}</p>
      {m.params.length > 0 && (
        <DocTable className="!my-4" head={['Parameter', 'Type', 'Description']} rows={m.params.map((p) => [<code key={p.name} className="text-[12.5px]">{p.name}</code>, p.type, p.desc])} />
      )}
      <dl className="mt-3 grid gap-x-6 gap-y-3 text-[14px] text-ink-2 sm:grid-cols-[110px_1fr]">
        <dt className="font-semibold text-ink">Returns</dt>
        <dd>{m.returns}</dd>
        {d && d.guards.length > 0 && (
          <>
            <dt className="font-semibold text-ink">Requires</dt>
            <dd><ul className="list-disc space-y-1 pl-5 marker:text-brass">{d.guards.map((g) => <li key={g}>{g}</li>)}</ul></dd>
          </>
        )}
        {d && (
          <>
            <dt className="font-semibold text-ink">Effect</dt>
            <dd><ul className="list-disc space-y-1 pl-5 marker:text-brass">{d.effects.map((g) => <li key={g}>{g}</li>)}</ul>{d.notes && <p className="mt-2 text-[13px] text-muted">{d.notes}</p>}</dd>
          </>
        )}
      </dl>
    </section>
  );
}

const GROUPS: { id: MethodSpec['group'][]; title: string; lead?: string }[] = [
  { id: ['ledger'], title: 'Ledger', lead: 'Funding and withdrawing. Stakes and deposits are paid from this credit.' },
  { id: ['offer'], title: 'Offer', lead: 'Opening, cancelling, expiring and accepting.' },
  { id: ['return', 'claim'], title: 'Return and claim', lead: 'Handing back, releasing, claiming and responding.' },
  { id: ['review', 'settle'], title: 'Review and settlement' },
  { id: ['views'], title: 'Views', lead: 'Read-only calls; free and callable without a wallet.' },
];

export default function Reference() {
  return (
    <>
      <p>
        The contract exposes <strong>{METHODS.length} public methods</strong>: {METHODS.filter((m) => m.kind !== 'view').length} that change state and {METHODS.filter((m) => m.kind === 'view').length} read-only views. Every failed guard raises an <code>[EXPECTED]</code> error with a fixed message; the full list is under <Link to="/docs/errors">Errors</Link>.
      </p>
      <h3>Conventions</h3>
      <ul>
        <li><strong>Addresses are strings.</strong> Pass them as <code>0x…</code> text (parameters called <code>owner_text</code>, <code>holder_text</code>).</li>
        <li><strong>Amounts are integers in wei.</strong> 1 GEN = 10^18 wei. The interface converts from decimal GEN with exact integer arithmetic and never uses floating point for money.</li>
        <li><strong>Masks.</strong> Bit <code>n−1</code> is item <code>In</code>: items I2 and I5 are <code>2 + 16 = 18</code>.</li>
        <li><strong>Time</strong> is unix seconds. The contract uses the time of the transaction&apos;s block.</li>
        <li><strong>The pair <code>(owner_text, loan_id)</code></strong> identifies a loan. Loan ids are unique per owner, not globally.</li>
      </ul>

      {GROUPS.map((g) => (
        <div key={g.title}>
          <h2>{g.title}</h2>
          {g.lead && <p>{g.lead}</p>}
          {METHODS.filter((m) => g.id.includes(m.group)).map((m) => <MethodCard key={m.name} m={m} />)}
        </div>
      ))}

      <h2>Stored values and enumerations</h2>
      <DocTable
        head={['Field', 'Values']}
        rows={[
          ['status', 'offered, active, claimed, settled, cancelled'],
          ['settlement (label)', 'offer_cancelled, offer_expired, released_by_owner, no_claim_deposit_returned, claim_accepted_by_holder, review_<ruling>'],
          ['ruling', 'ruled, owner_foul, holder_foul, owner_evidence_tampered, holder_evidence_tampered, owner_evidence_unavailable, holder_evidence_unavailable, burden_unmet, claim_withdrawn'],
          ['reason', 'owner_unavailable, holder_unavailable, observation_failure, consensus_execution_failure, invalid_consensus_result, or party:reason for an evidence fault (for example owner:hash_mismatch)'],
          ['instruction attempt flags', 'yes, no, unclear'],
        ]}
      />

      <h2>Constants compiled into v0.1.0</h2>
      <DocTable
        head={['Constant', 'Value']}
        rows={[
          ['Items per loan', '1 – 8'],
          ['Minimum deposit / stake / item cap', '10^15 / 10^14 / 10^13 wei'],
          ['Minimum window', '120 seconds'],
          ['Maximum accept horizon / loan term', '30 days / 90 days'],
          ['Maximum claim window / response window', '14 days / 7 days'],
          ['Review window', '3 days'],
          ['Review calls / semantic assessments per claim', '8 / 3'],
          ['Cooldown', '60 s doubling to 3,600 s'],
          ['Unavailable strikes per side', '4'],
          ['Minimum confidence', '80'],
          ['Document size / URL length', '30,000 bytes / 512 characters'],
          ['Title / summary / loan id', '120 / 600 / 64 characters'],
        ]}
      />
      <p>
        <code>get_info</code> returns the same values live. This app uses the compiled-in numbers above for its client-side checks (so a form can warn you before your wallet opens), and the contract remains the final judge.
      </p>
    </>
  );
}
