import { Link } from 'react-router-dom';
import { fmtDateTime, fmtDuration, formatGen, maskToItems, shortAddr, sumCaps } from '../../lib/format';
import { STATUS_META, timelineOf } from '../../lib/model';
import type { Claim, Loan } from '../../lib/model';
import { Icon } from '../Icon';
import { AddressChip, Badge, useNow } from '../ui';

export function StatusBadge({ status }: { status: Loan['status'] }) {
  const m = STATUS_META[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge tone={m.tone} dot>{m.label}</Badge>;
}

/** Item-by-item table: cap, whether it was claimed, and how it ended up. */
export function ItemTable({ loan, claim }: { loan: Loan; claim: Claim | null }) {
  const settled = loan.status === 'settled';
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-[520px] text-left text-sm" data-testid="item-table">
        <thead>
          <tr className="border-b border-line bg-paper-2/80 text-[11px] uppercase tracking-[0.12em] text-muted">
            <th className="px-4 py-2.5">Item</th>
            <th className="px-4 py-2.5">Deduction cap</th>
            <th className="px-4 py-2.5">Claim</th>
            <th className="px-4 py-2.5">Outcome</th>
          </tr>
        </thead>
        <tbody>
          {loan.caps.map((cap, i) => {
            const n = i + 1;
            const bit = 1 << i;
            const claimed = !!claim && (claim.claimedMask & bit) !== 0;
            const accepted = !!claim && (claim.acceptedMask & bit) !== 0;
            const disputed = !!claim && (claim.disputedMask & bit) !== 0;
            const ruledDamaged = !!claim && (claim.ruledMask & bit) !== 0;
            const deducted = settled && (loan.deductedMask & bit) !== 0;
            let outcome: React.ReactNode = <span className="text-muted">—</span>;
            if (settled) outcome = deducted ? <Badge tone="bad">Deducted · {formatGen(cap)} GEN</Badge> : <Badge tone="ok">Kept clean</Badge>;
            else if (claimed && accepted) outcome = <Badge tone="bad">Accepted by holder</Badge>;
            else if (claimed && disputed && claim?.ruling) outcome = ruledDamaged ? <Badge tone="bad">Ruled damaged</Badge> : <Badge tone="ok">Not deducted</Badge>;
            else if (claimed && disputed) outcome = <Badge tone="warn">Disputed</Badge>;
            return (
              <tr key={n} className="border-b border-line/70 last:border-0">
                <td className="px-4 py-3 font-display text-base font-semibold">I{n}</td>
                <td className="px-4 py-3 font-mono text-[13px]">{formatGen(cap)} GEN</td>
                <td className="px-4 py-3">{claimed ? <Badge tone="warn">Claimed</Badge> : <span className="text-muted">—</span>}</td>
                <td className="px-4 py-3">{outcome}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-paper-2/60 text-[13px]">
            <td className="px-4 py-2.5 font-semibold">Total caps</td>
            <td className="px-4 py-2.5 font-mono font-semibold">{formatGen(loan.capsTotal)} GEN</td>
            <td className="px-4 py-2.5 text-muted" colSpan={2}>
              Deposit {formatGen(loan.depositWei)} GEN · stake {formatGen(loan.stakeWei)} GEN
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function LoanTimeline({ loan, claim }: { loan: Loan; claim: Claim | null }) {
  const steps = timelineOf(loan, claim);
  return (
    <ol className="grid gap-3 sm:grid-cols-7" aria-label="Loan progress" data-testid="timeline">
      {steps.map((s, i) => (
        <li key={s.id} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
          {i > 0 && <span className={`absolute -top-3 left-3.5 h-3 w-px sm:left-[-50%] sm:top-3.5 sm:h-px sm:w-full ${s.state === 'done' || s.state === 'current' ? 'bg-cobalt/40' : 'bg-line-strong'}`} />}
          <span
            className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${
              s.state === 'done'
                ? 'border-cobalt bg-cobalt text-white'
                : s.state === 'current'
                  ? 'border-cobalt bg-cobalt-50 text-cobalt shadow-[0_0_0_4px_rgb(var(--cobalt)/0.12)]'
                  : s.state === 'skipped'
                    ? 'border-line bg-paper-2 text-muted'
                    : 'border-line-strong bg-surface text-muted'
            }`}
          >
            {s.state === 'done' ? <Icon name="check" size={13} /> : s.state === 'skipped' ? '–' : i + 1}
          </span>
          <span className={`text-[12.5px] leading-tight ${s.state === 'todo' || s.state === 'skipped' ? 'text-muted' : 'font-semibold text-ink'}`}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Countdown({ target, now }: { target: number; now: number }) {
  const left = target - now;
  if (left <= 0) return <span className="text-muted">passed {fmtDuration(-left)} ago</span>;
  return <span className="font-semibold text-cobalt">in {fmtDuration(left)}</span>;
}

/** `now` lets the interactive demo run these deadlines on its own virtual clock. */
export function Deadlines({ loan, claim, now: fixedNow }: { loan: Loan; claim: Claim | null; now?: number }) {
  const live = useNow();
  const now = fixedNow ?? live;
  const rows: { label: string; at: number; show: boolean }[] = [
    { label: 'Accept by', at: loan.acceptBy, show: loan.status === 'offered' },
    { label: 'Due back', at: loan.returnBy, show: loan.acceptedAt > 0 },
    { label: 'Claim window closes', at: loan.claimBy, show: loan.status === 'active' || (loan.acceptedAt > 0 && loan.status === 'claimed') },
    { label: 'Holder must respond by', at: claim?.respondBy ?? 0, show: !!claim && claim.respondedAt === 0 && loan.status === 'claimed' },
    { label: 'Review window opens', at: claim?.reviewStart ?? 0, show: !!claim && loan.status === 'claimed' && (claim?.reviewStart ?? 0) > now },
    { label: 'Review window closes', at: claim?.reviewBy ?? 0, show: !!claim && loan.status === 'claimed' && !claim?.ruling },
  ];
  const visible = rows.filter((r) => r.show && r.at > 0);
  if (visible.length === 0) return null;
  return (
    <dl className="divide-y divide-line rounded-xl border border-line bg-surface text-sm" data-testid="deadlines">
      {visible.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <dt className="flex items-center gap-2 text-muted"><Icon name="clock" size={15} /> {r.label}</dt>
          <dd className="text-right">
            <span className="mr-3 text-xs text-muted">{fmtDateTime(r.at)}</span>
            <Countdown target={r.at} now={now} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function LoanCard({ loan, account }: { loan: Loan; account?: string | null }) {
  const mine = account && (account.toLowerCase() === loan.owner.toLowerCase() ? 'owner' : account.toLowerCase() === loan.holder.toLowerCase() ? 'holder' : null);
  return (
    <Link
      to={`/loan/${loan.owner}/${encodeURIComponent(loan.loanId)}`}
      className="card card-pad group flex flex-col gap-4 transition hover:-translate-y-0.5 hover:shadow-lift"
      data-testid="loan-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-muted">{loan.loanId}</p>
          <h3 className="mt-0.5 truncate text-xl font-semibold group-hover:text-cobalt">{loan.title}</h3>
        </div>
        <StatusBadge status={loan.status} />
      </div>
      <p className="line-clamp-2 text-sm leading-relaxed text-ink-2">{loan.summary}</p>
      <div className="grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted">Deposit</p>
          <p className="font-mono font-semibold">{formatGen(loan.depositWei)}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted">Items</p>
          <p className="font-semibold">{loan.itemCount}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted">{mine ? 'Your role' : 'Owner'}</p>
          <p className={mine ? 'font-semibold capitalize text-cobalt' : 'font-mono text-[12.5px]'}>{mine ?? shortAddr(loan.owner)}</p>
        </div>
      </div>
    </Link>
  );
}

export function PartyRow({ label, address, you }: { label: string; address: string; you: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <AddressChip address={address} you={you} />
    </div>
  );
}

export function claimSummary(loan: Loan, claim: Claim | null): string {
  if (!claim) return '';
  const claimed = maskToItems(claim.claimedMask).map((n) => `I${n}`).join(', ');
  return `${claimed} (up to ${formatGen(sumCaps(loan.caps, claim.claimedMask))} GEN)`;
}
