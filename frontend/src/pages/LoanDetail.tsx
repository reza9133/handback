import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ActionPanel } from '../components/loan/ActionPanel';
import { Deadlines, ItemTable, LoanTimeline, PartyRow, StatusBadge } from '../components/loan/LoanParts';
import { Icon } from '../components/Icon';
import { HashSpinner, PageLoader } from '../components/Spinners';
import { Badge, Button, Callout, Card, EmptyState, ErrorNote, ExternalLink, HashChip } from '../components/ui';
import { fetchLoan, useAsync } from '../lib/hooks';
import type { LoanBundle } from '../lib/hooks';
import { fmtDateTime, fmtDuration, formatGen, sameAddress } from '../lib/format';
import { verifyUrlHash } from '../lib/hash';
import type { UrlVerdict } from '../lib/hash';
import { RULING_META, reasonText, settlementText } from '../lib/model';
import type { Claim, Loan } from '../lib/model';
import { validateAddress, validateLoanId } from '../lib/validate';
import { useWallet } from '../lib/wallet/WalletContext';

function VerifyRow({ label, url, hash }: { label: string; url: string; hash: string }) {
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null);
  if (!url) {
    return (
      <div className="py-3">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-sm text-muted">None committed.</p>
      </div>
    );
  }
  return (
    <div className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{label}</p>
        <Button
          variant="ghost"
          small
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setVerdict(null);
            setVerdict(await verifyUrlHash(url, hash));
            setBusy(false);
          }}
        >
          <Icon name="shield" size={14} /> Verify hash
        </Button>
      </div>
      <a href={url} target="_blank" rel="noreferrer" className="mt-1 block break-all font-mono text-[12px] text-cobalt hover:underline">{url}</a>
      <div className="mt-1.5"><HashChip hash={hash} /></div>
      <div className="mt-1.5 min-h-[18px] text-xs">
        {busy && <HashSpinner label="Fetching and hashing" />}
        {verdict?.kind === 'match' && <span className="font-semibold text-ok">The hosted bytes match the committed hash ({verdict.bytes.toLocaleString()} bytes).</span>}
        {verdict?.kind === 'mismatch' && <span className="font-semibold text-bad">The hosted bytes do NOT match the committed hash (got {verdict.hash.slice(0, 16)}…).</span>}
        {verdict?.kind === 'unreachable' && <span className="text-warn">Could not check from the browser: {verdict.reason}.</span>}
      </div>
    </div>
  );
}

function Meter({ label, used, max }: { label: string; used: number; max: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-muted"><span>{label}</span><span className="font-mono">{used} / {max}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper-3/70">
        <div className="h-full rounded-full bg-cobalt" style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
      </div>
    </div>
  );
}

function ClaimPanel({ loan, claim }: { loan: Loan; claim: Claim }) {
  const ruling = claim.ruling ? RULING_META[claim.ruling] : null;
  return (
    <Card ruled className="card-pad" >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-semibold">Claim &amp; review</h2>
        <span className="text-xs text-muted">Filed {fmtDateTime(claim.claimedAt)}</span>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">Claimed by the owner</dt><dd className="font-semibold">{claim.claimedItems.map((n) => `I${n}`).join(', ')}</dd></div>
        <div><dt className="text-muted">Accepted by the holder</dt><dd className="font-semibold">{claim.respondedAt ? (claim.acceptedMask ? claim.claimedItems.filter((n) => claim.acceptedMask & (1 << (n - 1))).map((n) => `I${n}`).join(', ') : 'none') : 'no response yet'}</dd></div>
        <div><dt className="text-muted">Disputed</dt><dd className="font-semibold">{claim.respondedAt || claim.disputedMask ? (claim.disputedItems.map((n) => `I${n}`).join(', ') || 'none') : '—'}</dd></div>
        <div><dt className="text-muted">Holder responded</dt><dd className="font-semibold">{claim.respondedAt ? fmtDateTime(claim.respondedAt) : `not yet (deadline ${fmtDateTime(claim.respondBy)})`}</dd></div>
      </dl>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Meter label="Review calls" used={claim.reviewCalls} max={8} />
        <Meter label="Semantic assessments" used={claim.attempts} max={3} />
        <Meter label="Owner / holder fetch strikes" used={claim.ownerMisses + claim.holderMisses} max={4} />
      </div>

      {ruling ? (
        <div className="mt-6 rounded-xl border border-line-strong bg-paper-2/60 p-4" data-testid="ruling">
          <div className="flex flex-wrap items-center gap-2">
            <Icon name="gavel" size={18} className="text-brass-600" />
            <h3 className="text-lg font-semibold">Ruling</h3>
            <Badge tone={ruling.tone}>{ruling.label}</Badge>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{ruling.text}</p>
          {claim.ruling === 'ruled' && (
            <p className="mt-2 text-sm"><span className="text-muted">Items ruled damaged:</span> <strong>{claim.ruledMask ? claim.claimedItems.filter((n) => claim.ruledMask & (1 << (n - 1))).map((n) => `I${n}`).join(', ') : 'none'}</strong></p>
          )}
          {(claim.confidence > 0 || claim.rationale) && (
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div><p className="text-xs text-muted">Confidence</p><p className="font-mono font-semibold">{claim.confidence}%</p></div>
              <div><p className="text-xs text-muted">Owner steering flag</p><p className="font-semibold">{claim.ownerInstructionAttempt || '—'}</p></div>
              <div><p className="text-xs text-muted">Holder steering flag</p><p className="font-semibold">{claim.holderInstructionAttempt || '—'}</p></div>
            </div>
          )}
          {claim.rationale && (
            <blockquote className="mt-3 border-l-2 border-brass/60 pl-3 text-sm italic text-ink-2">
              {claim.rationale}
              <footer className="mt-1 text-[11px] not-italic text-muted">Validator rationale. It is stored for transparency and never authorizes a payout.</footer>
            </blockquote>
          )}
        </div>
      ) : (
        loan.status === 'claimed' && (
          <Callout tone="note" title="No ruling yet">
            {claim.disputedMask === 0 && claim.respondedAt === 0 ? 'The holder has until the response deadline to answer. After that, either party may request a validator review.' : claim.disputedMask === 0 ? 'Nothing is disputed.' : 'Either party can request a validator review while the review window is open. If nothing decisive happens, the disputed items settle with no deduction.'}
          </Callout>
        )
      )}
      {claim.reason && (
        <p className="mt-3 text-xs text-muted">Last review note: <code className="rounded bg-paper-2 px-1">{claim.reason}</code> — {reasonText(claim.reason)}</p>
      )}
      {claim.retryAt > 0 && !claim.ruling && <p className="mt-1 text-xs text-muted">Next review possible after {fmtDateTime(claim.retryAt)}.</p>}
    </Card>
  );
}

function Detail({ bundle, reload }: { bundle: LoanBundle; reload: () => void }) {
  const { loan, claim } = bundle;
  const wallet = useWallet();
  const account = wallet.status === 'connected' ? wallet.account : null;
  const settled = loan.status === 'settled';
  const meta = settled ? settlementText(loan.settlement) : '';

  // Gentle auto-refresh while the loan can still change.
  useEffect(() => {
    if (loan.status === 'settled' || loan.status === 'cancelled') return;
    const id = setInterval(reload, 30_000);
    return () => clearInterval(id);
  }, [loan.status, reload]);

  return (
    <>
      <header className="border-b border-line bg-paper/60">
        <div className="container-page py-8">
          <Link to="/loans" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-cobalt"><Icon name="arrowLeft" size={14} /> All loans</Link>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="font-mono text-xs text-muted">{loan.loanId}</p>
              <h1 className="mt-1 text-4xl font-semibold leading-tight sm:text-5xl" data-testid="loan-title">{loan.title}</h1>
              <p className="mt-3 text-[17px] leading-relaxed text-ink-2">{loan.summary}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={loan.status} />
              <Button variant="secondary" small onClick={reload}><Icon name="refresh" size={14} /> Refresh</Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page space-y-8 py-10">
        <Card className="card-pad"><LoanTimeline loan={loan} claim={claim} /></Card>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-2xl font-semibold">Inventory &amp; caps</h2>
              <ItemTable loan={loan} claim={claim} />
            </section>

            {claim && <ClaimPanel loan={loan} claim={claim} />}

            {settled && (
              <Card ruled className="card-pad" >
                <h2 className="text-2xl font-semibold">Settlement</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{meta}</p>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                  <div className="rounded-xl border border-line bg-paper-2/60 p-3"><dt className="text-xs text-muted">Deducted for the owner</dt><dd className="font-mono font-semibold">{formatGen(loan.deductedWei)} GEN</dd></div>
                  <div className="rounded-xl border border-line bg-paper-2/60 p-3"><dt className="text-xs text-muted">Deposit returned to the holder</dt><dd className="font-mono font-semibold">{formatGen(loan.returnedWei)} GEN</dd></div>
                  <div className="rounded-xl border border-line bg-paper-2/60 p-3"><dt className="text-xs text-muted">Stake forfeited to the holder</dt><dd className="font-mono font-semibold">{formatGen(loan.stakeForfeitedWei)} GEN</dd></div>
                </dl>
                <p className="mt-3 text-xs text-muted">Settled {fmtDateTime(loan.settledAt)}. These amounts are credits on the ledger; each party withdraws their own from the <Link to="/account" className="font-semibold text-cobalt underline">Account page</Link>.</p>
              </Card>
            )}
            {loan.status === 'cancelled' && (
              <Callout tone="note" title="Offer closed">{settlementText(loan.settlement)} The stake ({formatGen(loan.stakeWei)} GEN) is back in the owner&apos;s credit.</Callout>
            )}

            <Card className="card-pad">
              <h2 className="text-2xl font-semibold">Committed evidence</h2>
              <p className="mt-1 text-sm text-muted">Validators fetch these exact bytes. Anything that does not hash to the committed value is the committing party&apos;s fault.</p>
              <div className="mt-3 divide-y divide-line">
                <VerifyRow label="Inventory (owner)" url={loan.inventoryUrl} hash={loan.inventoryHash} />
                <VerifyRow label="Holder condition report" url={loan.holderReportUrl} hash={loan.holderReportHash} />
                {claim && <VerifyRow label="Owner inspection report" url={claim.ownerReportUrl} hash={claim.ownerReportHash} />}
              </div>
            </Card>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <ActionPanel bundle={bundle} onChanged={reload} />
            <Deadlines loan={loan} claim={claim} />
            <Card className="card-pad">
              <h2 className="text-xl font-semibold">Parties</h2>
              <div className="mt-1 divide-y divide-line">
                <PartyRow label="Owner" address={loan.owner} you={sameAddress(account, loan.owner)} />
                <PartyRow label="Holder" address={loan.holder} you={sameAddress(account, loan.holder)} />
              </div>
            </Card>
            <Card className="card-pad">
              <h2 className="text-xl font-semibold">Terms</h2>
              <dl className="mt-2 divide-y divide-line text-sm">
                {[
                  ['Deposit', `${formatGen(loan.depositWei)} GEN`],
                  ['Owner stake', `${formatGen(loan.stakeWei)} GEN`],
                  ['Items', String(loan.itemCount)],
                  ['Created', fmtDateTime(loan.createdAt)],
                  ['Accept by', fmtDateTime(loan.acceptBy)],
                  ['Due back', fmtDateTime(loan.returnBy)],
                  ['Claim window', fmtDuration(loan.claimWindow)],
                  ['Response window', fmtDuration(loan.respondWindow)],
                  ...(loan.acceptedAt ? [['Accepted', fmtDateTime(loan.acceptedAt)]] : []),
                  ...(loan.returnedAt ? [['Handed back', fmtDateTime(loan.returnedAt)]] : []),
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-3 text-xs"><ExternalLink href={`https://explorer-studio.genlayer.com/address/${loan.owner}`} className="text-cobalt hover:underline">Owner on explorer</ExternalLink></p>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}

export default function LoanDetail() {
  const { owner = '', id = '' } = useParams();
  const bad = validateAddress(owner, 'owner address') ?? validateLoanId(id);
  const state = useAsync(bad ? null : () => fetchLoan(owner, id, true), [owner, id]);

  if (bad) {
    return (
      <div className="container-page py-16">
        <EmptyState title="That loan link is not valid" action={<Link to="/loans" className="btn-primary">Browse loans</Link>}>{bad}</EmptyState>
      </div>
    );
  }
  if (state.loading && !state.data) return <div className="container-page"><PageLoader label="Reading the loan from Studionet…" hint="Two read calls: the terms, then the claim if there is one." /></div>;
  if (state.error && !state.data) {
    const notFound = /not found/i.test(state.error.detail);
    return (
      <div className="container-page py-16">
        {notFound ? (
          <EmptyState title="Loan not found" action={<Link to="/loans" className="btn-primary">Browse loans</Link>}>
            The contract has no loan <code>{id}</code> for owner <code className="break-all">{owner}</code>. Loans are keyed by owner address and id.
          </EmptyState>
        ) : (
          <ErrorNote title={state.error.title} onRetry={state.reload}>{state.error.detail}</ErrorNote>
        )}
      </div>
    );
  }
  if (!state.data) return null;
  return <Detail bundle={state.data} reload={state.reload} />;
}
