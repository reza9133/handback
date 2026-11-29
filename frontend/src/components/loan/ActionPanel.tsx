import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fetchCredit, useAsync } from '../../lib/hooks';
import type { LoanBundle } from '../../lib/hooks';
import { formatGen, itemsToMask, sumCaps } from '../../lib/format';
import { RULING_META, actionsFor, projectSettlement, roleOf } from '../../lib/model';
import type { ActionId, ActionState, Claim, Loan } from '../../lib/model';
import { useWallet } from '../../lib/wallet/WalletContext';
import { Icon } from '../Icon';
import { useTx } from '../tx/TxContext';
import type { TxRequest } from '../tx/TxContext';
import { Badge, Button, Callout, Modal, useNow } from '../ui';
import { EvidenceField, evidenceError } from './EvidenceField';
import type { Evidence } from './EvidenceField';

const EMPTY: Evidence = { url: '', hash: '' };

function ItemPicker({
  loan,
  allowed,
  selected,
  onToggle,
  verb,
}: {
  loan: Loan;
  allowed: number[];
  selected: number[];
  onToggle: (n: number) => void;
  verb: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Items">
      {allowed.map((n) => {
        const on = selected.includes(n);
        return (
          <label
            key={n}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${on ? 'border-cobalt bg-cobalt-50' : 'border-line-strong bg-surface hover:border-cobalt/40'}`}
          >
            <input type="checkbox" className="h-4 w-4 accent-[#110FFF]" checked={on} onChange={() => onToggle(n)} data-testid={`item-${n}`} />
            <span className="flex-1">
              <span className="block font-display text-base font-semibold">I{n}</span>
              <span className="block text-xs text-muted">{verb} · cap {formatGen(loan.caps[n - 1] ?? 0n)} GEN</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

function Footer({ onClose, onGo, disabled, label }: { onClose: () => void; onGo: () => void; disabled?: boolean; label: string }) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" onClick={onClose}>
        Cancel
      </Button>
      <Button onClick={onGo} disabled={disabled} data-testid="dialog-continue">
        {label}
      </Button>
    </div>
  );
}

interface DialogProps {
  loan: Loan;
  claim: Claim | null;
  account: string;
  close: () => void;
  start: (req: TxRequest) => void;
}

function AcceptDialog({ loan, account, close, start }: DialogProps) {
  const credit = useAsync(() => fetchCredit(account, true), [account]);
  const [read, setRead] = useState(false);
  const have = credit.data ?? 0n;
  const short = loan.depositWei > have ? loan.depositWei - have : 0n;
  const ready = !credit.loading && short === 0n && read;
  return (
    <Modal
      open
      onClose={close}
      title="Accept loan and lock the deposit"
      footer={
        <Footer
          onClose={close}
          disabled={!ready}
          label="Review & accept"
          onGo={() =>
            start({
              title: 'Accept loan',
              method: 'accept_loan',
              args: [loan.owner, loan.loanId, loan.inventoryHash],
              summary: 'You lock the deposit from your ledger credit. From this moment the terms cannot change.',
              rows: [
                { label: 'Loan', value: loan.loanId },
                { label: 'Deposit locked', value: `${formatGen(loan.depositWei)} GEN` },
                { label: 'Worst-case deduction', value: `${formatGen(loan.capsTotal)} GEN (sum of caps)` },
                { label: 'Inventory hash quoted', value: <span className="font-mono text-xs">{loan.inventoryHash.slice(0, 18)}…</span> },
              ],
            })
          }
        />
      }
    >
      <p className="text-sm leading-relaxed text-ink-2">
        The deposit is paid from your <strong>ledger credit</strong>. Quoting the inventory hash proves you saw exactly what the owner committed.
      </p>
      <dl className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
        <div className="flex justify-between px-4 py-2.5"><dt className="text-muted">Deposit to lock</dt><dd className="font-mono font-semibold">{formatGen(loan.depositWei)} GEN</dd></div>
        <div className="flex justify-between px-4 py-2.5"><dt className="text-muted">Your available credit</dt><dd className="font-mono font-semibold">{credit.loading ? '…' : `${formatGen(have)} GEN`}</dd></div>
        <div className="flex justify-between px-4 py-2.5"><dt className="text-muted">Most you can lose</dt><dd className="font-mono font-semibold">{formatGen(loan.capsTotal)} GEN</dd></div>
      </dl>
      {short > 0n && (
        <Callout tone="warn" title="Not enough credit yet">
          You need {formatGen(short)} GEN more credit. <Link to="/account" className="font-semibold text-cobalt underline" onClick={close}>Open the Account page</Link> to deposit it, then come back.
        </Callout>
      )}
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-ink-2">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#110FFF]" checked={read} onChange={(e) => setRead(e.target.checked)} data-testid="accept-read" />
        <span>
          I read the inventory at{' '}
          <a href={loan.inventoryUrl} target="_blank" rel="noreferrer" className="break-all font-mono text-[12px] text-cobalt underline">{loan.inventoryUrl}</a> and agree to each item&apos;s condition and cap.
        </span>
      </label>
    </Modal>
  );
}

function HandBackDialog({ loan, close, start }: DialogProps) {
  const [report, setReport] = useState<Evidence>(EMPTY);
  const err = evidenceError(report, true);
  return (
    <Modal
      open
      onClose={close}
      wide
      title="Hand back the property"
      footer={
        <Footer
          onClose={close}
          disabled={!!err}
          label="Review & hand back"
          onGo={() =>
            start({
              title: 'Hand back',
              method: 'hand_back',
              args: [loan.owner, loan.loanId, report.url.trim(), report.hash.trim()],
              summary: report.url.trim() ? 'You declare the return and commit your own condition report at this moment.' : 'You declare the return without a report of your own.',
              rows: [{ label: 'Holder report', value: report.url.trim() ? 'committed (URL + SHA-256)' : 'none' }],
            })
          }
        />
      }
    >
      <p className="text-sm leading-relaxed text-ink-2">
        Declaring the return starts the owner&apos;s claim window. You may commit your own condition report <em>now</em>; it is fixed before any claim exists, so it cannot be tailored to a claim.
      </p>
      <div className="mt-4">
        <EvidenceField label="Your condition report" optional value={report} onChange={setReport} hint="Describe each item as I1..In. Leave both fields empty to submit no report." />
      </div>
    </Modal>
  );
}

function ClaimDialog({ loan, close, start }: DialogProps) {
  const [items, setItems] = useState<number[]>([]);
  const [report, setReport] = useState<Evidence>(EMPTY);
  const all = Array.from({ length: loan.itemCount }, (_, i) => i + 1);
  const mask = items.length ? itemsToMask(items) : 0;
  const err = evidenceError(report);
  return (
    <Modal
      open
      onClose={close}
      wide
      title="File a claim"
      footer={
        <Footer
          onClose={close}
          disabled={items.length === 0 || !!err}
          label="Review & file claim"
          onGo={() =>
            start({
              title: 'File claim',
              method: 'file_claim',
              args: [loan.loanId, mask, report.url.trim(), report.hash.trim()],
              summary: 'You claim the selected items as damaged or missing, backed by a hash-committed report. This can be done once.',
              rows: [
                { label: 'Items claimed', value: items.map((n) => `I${n}`).join(', ') },
                { label: 'Claim mask', value: <span className="font-mono">{mask}</span> },
                { label: 'At most deducted', value: `${formatGen(sumCaps(loan.caps, mask))} GEN` },
              ],
            })
          }
        />
      }
    >
      <p className="text-sm leading-relaxed text-ink-2">Pick the items you say came back damaged or did not come back at all. The holder can accept any of them on the spot; the rest goes to validators.</p>
      <div className="mt-4">
        <ItemPicker loan={loan} allowed={all} selected={items} verb="claim" onToggle={(n) => setItems((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n].sort((a, b) => a - b)))} />
      </div>
      <p className="mt-3 text-sm text-muted">
        Maximum deduction: <strong className="font-mono text-ink">{formatGen(sumCaps(loan.caps, mask))} GEN</strong>
      </p>
      <div className="mt-4">
        <EvidenceField
          label="Your inspection report"
          value={report}
          onChange={setReport}
          hint="Required. Describe every claimed item as I1..In, say what changed against the inventory, and never address the reviewer: instruction attempts void your claim."
        />
      </div>
    </Modal>
  );
}

function RespondDialog({ loan, claim, close, start }: DialogProps) {
  const [accepted, setAccepted] = useState<number[]>([]);
  const [report, setReport] = useState<Evidence>(EMPTY);
  const claimed = claim?.claimedItems ?? [];
  const mask = accepted.length ? itemsToMask(accepted) : 0;
  const canAttach = !loan.holderReportUrl;
  const err = canAttach ? evidenceError(report, true) : null;
  const disputed = claimed.filter((n) => !accepted.includes(n));
  return (
    <Modal
      open
      onClose={close}
      wide
      title="Respond to the claim"
      footer={
        <Footer
          onClose={close}
          disabled={!!err}
          label="Review & respond"
          onGo={() =>
            start({
              title: 'Respond to claim',
              method: 'respond_to_claim',
              args: [loan.owner, loan.loanId, mask, canAttach ? report.url.trim() : '', canAttach ? report.hash.trim() : ''],
              summary: 'You answer once. Accepted items are deducted at their caps immediately; everything else stays disputed for validator review.',
              rows: [
                { label: 'Accepted', value: accepted.length ? accepted.map((n) => `I${n}`).join(', ') : 'none' },
                { label: 'Disputed', value: disputed.length ? disputed.map((n) => `I${n}`).join(', ') : 'none (settles now)' },
                { label: 'Deducted now', value: `${formatGen(sumCaps(loan.caps, mask))} GEN` },
              ],
            })
          }
        />
      }
    >
      <p className="text-sm leading-relaxed text-ink-2">
        The owner claimed <strong>{claimed.map((n) => `I${n}`).join(', ')}</strong>. Accept only what you agree is damaged. You can respond once.
      </p>
      <div className="mt-4">
        <ItemPicker loan={loan} allowed={claimed} selected={accepted} verb="accept" onToggle={(n) => setAccepted((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl border border-line bg-paper-2/60 p-3"><p className="text-xs text-muted">Deducted now</p><p className="font-mono font-semibold">{formatGen(sumCaps(loan.caps, mask))} GEN</p></div>
        <div className="rounded-xl border border-line bg-paper-2/60 p-3"><p className="text-xs text-muted">Left for validators</p><p className="font-semibold">{disputed.length ? disputed.map((n) => `I${n}`).join(', ') : 'nothing'}</p></div>
      </div>
      {canAttach ? (
        <div className="mt-4">
          <EvidenceField label="Your condition report" optional value={report} onChange={setReport} hint="You did not commit a report at hand-back, so you may attach one now. After this nobody can add another." />
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted">You already committed a report at hand-back, so a second one cannot be attached.</p>
      )}
    </Modal>
  );
}

function ConfirmDialog({ title, body, rows, tone, label, request, close, start }: { title: string; body: ReactNode; rows?: TxRequest['rows']; tone?: 'danger'; label: string; request: TxRequest; close: () => void; start: (r: TxRequest) => void }) {
  return (
    <Modal
      open
      onClose={close}
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={() => start({ ...request, rows: request.rows ?? rows })} data-testid="dialog-continue">{label}</Button>
        </div>
      }
    >
      <div className="text-sm leading-relaxed text-ink-2">{body}</div>
      {rows && (
        <dl className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4 px-4 py-2.5"><dt className="text-muted">{r.label}</dt><dd className="text-right font-medium">{r.value}</dd></div>
          ))}
        </dl>
      )}
    </Modal>
  );
}

/** What settle_loan would credit, mirrored from Handback._settle. */
function settlementPreview(loan: Loan, claim: Claim | null) {
  if (loan.status === 'active' || !claim) return projectSettlement(loan, 0);
  const forfeited = claim.ruling === 'owner_evidence_tampered';
  return projectSettlement(loan, claim.acceptedMask | claim.ruledMask, forfeited);
}

function SimpleDialog({ id, loan, claim, close, start }: DialogProps & { id: ActionId }) {
  const common = { close, start };
  const key = [loan.owner, loan.loanId];
  switch (id) {
    case 'cancel_offer':
      return <ConfirmDialog {...common} title="Cancel this offer" tone="danger" label="Review & cancel" body="The offer closes and your stake returns to your ledger credit. Nothing else changes." request={{ title: 'Cancel offer', method: 'cancel_offer', args: [loan.loanId], summary: 'The offer closes; your stake returns to your credit.' }} rows={[{ label: 'Stake returned', value: `${formatGen(loan.stakeWei)} GEN` }]} />;
    case 'expire_offer':
      return <ConfirmDialog {...common} title="Expire this offer" label="Review & expire" body="Nobody accepted before the deadline. Anyone may close the offer; the stake goes back to the owner's credit." request={{ title: 'Expire offer', method: 'expire_offer', args: key, summary: 'Closes the unaccepted offer and returns the owner\'s stake.' }} rows={[{ label: 'Stake returned to owner', value: `${formatGen(loan.stakeWei)} GEN` }]} />;
    case 'release_loan': {
      return <ConfirmDialog {...common} title="Release the deposit" label="Review & release" body="You confirm the property is fine. The whole deposit is credited to the holder and your stake returns to you." request={{ title: 'Release deposit', method: 'release_loan', args: [loan.loanId], summary: 'The loan settles with no deduction.' }} rows={[{ label: 'To the holder', value: `${formatGen(loan.depositWei)} GEN` }, { label: 'To you (stake)', value: `${formatGen(loan.stakeWei)} GEN` }]} />;
    }
    case 'withdraw_claim':
      return <ConfirmDialog {...common} title="Withdraw the claim" tone="danger" label="Review & withdraw" body="You give up every disputed item. Items the holder already accepted still stand. This cannot be undone and the loan settles." request={{ title: 'Withdraw claim', method: 'withdraw_claim', args: [loan.loanId], summary: 'Gives up all disputed items and settles the loan.' }} />;
    case 'review_claim':
      return <ConfirmDialog {...common} title="Request validator review" label="Review & request" body={<>Validators fetch the committed inventory and reports and classify <strong>only the disputed items</strong>. The first decisive verdict is final. This costs one of at most {8} review calls for this claim and can take a minute or more.</>} request={{ title: 'Request review', method: 'review_claim', args: key, summary: 'Asks validators to classify the disputed items from the committed documents.' }} rows={[{ label: 'Disputed items', value: (claim?.disputedItems ?? []).map((n) => `I${n}`).join(', ') || '—' }, { label: 'Calls used so far', value: `${claim?.reviewCalls ?? 0} of 8` }]} />;
    case 'settle_loan': {
      const p = settlementPreview(loan, claim);
      const rulingNote = claim?.ruling ? RULING_META[claim.ruling]?.label : claim ? 'no decisive finding — burden of proof unmet' : 'no claim filed';
      return <ConfirmDialog {...common} title="Settle the loan" label="Review & settle" body={<>Settlement only credits the ledger — no transfer is emitted. Each party withdraws their own credit afterwards. Basis: <strong>{rulingNote}</strong>.</>} request={{ title: 'Settle loan', method: 'settle_loan', args: key, summary: 'Credits the owner and the holder on the ledger according to the outcome.' }} rows={[{ label: 'Deducted for the owner', value: `${formatGen(p.deducted)} GEN` }, { label: 'Credited to the owner', value: `${formatGen(p.toOwner)} GEN` }, { label: 'Credited to the holder', value: `${formatGen(p.toHolder)} GEN` }]} />;
    }
    default:
      return null;
  }
}

export function ActionPanel({ bundle, onChanged }: { bundle: LoanBundle; onChanged: () => void }) {
  const { loan, claim } = bundle;
  const wallet = useWallet();
  const tx = useTx();
  const now = useNow(5000);
  const [dialog, setDialog] = useState<ActionId | null>(null);
  const account = wallet.status === 'connected' ? wallet.account : null;
  const role = roleOf(loan, account);
  const actions = actionsFor(loan, claim, account, now);

  const terminal = loan.status === 'settled' || loan.status === 'cancelled';
  const start = (req: TxRequest) => {
    setDialog(null);
    tx.run({ ...req, onSuccess: () => { req.onSuccess?.(); onChanged(); } });
  };

  const ordered = [...actions].sort((a, b) => Number(b.enabled) - Number(a.enabled));
  const props = account ? { loan, claim, account, close: () => setDialog(null), start } : null;

  return (
    <div className="card card-ruled card-pad" data-testid="action-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Actions</h2>
        {account ? <Badge tone={role === 'visitor' ? 'neutral' : 'cobalt'} dot>{role === 'visitor' ? 'Observer' : `You are the ${role}`}</Badge> : null}
      </div>

      {!account && (
        <Callout tone="note" title="Connect a wallet to act">
          You can read everything without one. Connecting shows which actions this loan allows for your account.
          <div className="mt-3"><Button small onClick={wallet.openModal}><Icon name="wallet" size={14} /> Connect wallet</Button></div>
        </Callout>
      )}

      {terminal && (
        <p className="mt-3 text-sm text-muted">
          {loan.status === 'settled' ? 'This loan is settled. Withdraw your credit from the ' : 'This offer is closed. Withdraw any returned stake from the '}
          <Link to="/account" className="font-semibold text-cobalt underline">Account page</Link>.
        </p>
      )}

      {!terminal && (
        <ul className="mt-4 space-y-3">
          {ordered.map((a: ActionState) => (
            <li key={a.id} className={`flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${a.enabled ? 'border-line-strong bg-surface' : 'border-line bg-paper-2/40'}`}>
              <div className="min-w-0">
                <p className={`text-[15px] font-semibold ${a.enabled ? 'text-ink' : 'text-muted'}`}>{a.label}</p>
                <p className="text-xs text-muted">{a.enabled ? `Callable by ${a.who}.` : a.note}</p>
              </div>
              <Button
                small
                variant={a.tone === 'danger' ? 'danger' : a.primary ? 'primary' : 'secondary'}
                disabled={!a.enabled}
                onClick={() => setDialog(a.id)}
                data-testid={`action-${a.id}`}
              >
                Open
              </Button>
            </li>
          ))}
        </ul>
      )}

      {props && dialog === 'accept_loan' && <AcceptDialog {...props} />}
      {props && dialog === 'hand_back' && <HandBackDialog {...props} />}
      {props && dialog === 'file_claim' && <ClaimDialog {...props} />}
      {props && dialog === 'respond_to_claim' && <RespondDialog {...props} />}
      {props && dialog && !['accept_loan', 'hand_back', 'file_claim', 'respond_to_claim'].includes(dialog) && <SimpleDialog id={dialog} {...props} />}
      <p className="mt-4 text-[11px] leading-relaxed text-muted">
        Buttons mirror the contract&apos;s own guards, but the contract decides. Every call is simulated before your wallet opens.
      </p>
    </div>
  );
}
