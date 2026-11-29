import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { HashSpinner, OrbitSpinner } from '../components/Spinners';
import { Badge, HashChip } from '../components/ui';
import { fmtDuration, formatGen } from '../lib/format';
import { actionsFor } from '../lib/model';
import type { Claim, Loan } from '../lib/model';
import { PERSONAS } from './script';
import type { Frame, LogEvent, PersonaId, ReviewCall } from './script';
import type { Observation } from './simulator';

export const clockLabel = (t: number) =>
  new Date(t * 1000).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

const AVATAR: Record<PersonaId, string> = {
  mara: 'bg-cobalt text-white',
  theo: 'bg-brass text-white',
  validators: 'bg-[#14141F] text-white',
  anyone: 'bg-paper-3 text-ink-2',
};

export function Avatar({ id, size = 36 }: { id: PersonaId; size?: number }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center rounded-full font-display font-semibold ${AVATAR[id]}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
      {id === 'validators' ? <Icon name="scale" size={size * 0.5} /> : id === 'anyone' ? <Icon name="globe" size={size * 0.5} /> : PERSONAS[id].name[0]}
    </span>
  );
}

export function PersonaTag({ id }: { id: PersonaId }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar id={id} size={26} />
      <span className="text-sm font-semibold text-ink">{PERSONAS[id].name}</span>
      <span className="text-xs text-muted">{PERSONAS[id].role}</span>
    </span>
  );
}

/** A value that flashes when it changes. */
function Flash({ value, children }: { value: string; children: ReactNode }) {
  return (
    <motion.span key={value} initial={{ backgroundColor: 'rgba(17,15,255,0.18)' }} animate={{ backgroundColor: 'rgba(17,15,255,0)' }} transition={{ duration: 1.4 }} className="rounded px-1 font-mono font-semibold">
      {children}
    </motion.span>
  );
}

const g = (w: bigint) => formatGen(w, 18);

function Cell({ label, value, sub }: { label: string; value: bigint; sub?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-0.5 text-[15px]"><Flash value={value.toString()}>{g(value)}</Flash> <span className="text-xs text-muted">GEN</span></p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

export function LedgerPanel({ frame }: { frame: Frame }) {
  const a = frame.accounting;
  return (
    <div className="rounded-2xl border border-line bg-paper-2/50 p-4" data-testid="demo-ledger">
      <div className="mb-3 flex items-center justify-between">
        <p className="eyebrow">The ledger, live</p>
        <Badge tone={a.solvent ? 'ok' : 'bad'} dot>{a.solvent ? 'Books balance' : 'Shortfall'}</Badge>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {(['mara', 'theo'] as const).map((who) => (
          <div key={who} className="space-y-2">
            <PersonaTag id={who} />
            <Cell label="Wallet (demo)" value={frame.wallet[who]} />
            <Cell label="Credit in contract" value={frame.credit[who]} />
          </div>
        ))}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Icon name="lock" size={16} className="text-brass" /> Inside the contract</p>
          <Cell label="Locked deposit" value={a.totalLockedDeposits} />
          <Cell label="Locked stake" value={a.totalLockedStakes} />
          <Cell label="Contract holds" value={a.contractBalance} />
        </div>
      </div>
    </div>
  );
}

export function EventLog({ events }: { events: LogEvent[] }) {
  const rows = [...events].reverse();
  return (
    <div className="rounded-2xl border border-line bg-surface" data-testid="demo-log">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <p className="eyebrow">Transaction log</p>
        <span className="text-xs text-muted">{events.length} {events.length === 1 ? 'call' : 'calls'}</span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted">No calls yet.</p>
      ) : (
        <ul className="max-h-64 divide-y divide-line overflow-y-auto">
          {rows.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
              <Avatar id={e.actor} size={24} />
              <div className="min-w-0 flex-1">
                <p className="break-words font-mono text-[12.5px] text-ink">{e.method}<span className="text-muted">({e.args})</span></p>
                {!e.ok && <p className="mt-0.5 font-mono text-[12px] text-bad">{e.message}</p>}
              </div>
              <span className="shrink-0 text-right">
                <Badge tone={e.ok ? 'ok' : 'bad'}>{e.ok ? 'OK' : 'Rejected'}</Badge>
                <span className="mt-0.5 block text-[10.5px] text-muted">{clockLabel(e.at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The calls of one step, drawn like the app's confirmation dialog. */
export function TxCard({ events }: { events: LogEvent[] }) {
  if (events.length === 0) return null;
  return (
    <div className="space-y-2.5" data-testid="demo-tx">
      {events.map((e, i) => (
        <motion.div key={e.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.35 }} className={`rounded-xl border p-3.5 ${e.ok ? 'border-ok/30 bg-ok-50' : 'border-bad/30 bg-bad-50'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PersonaTag id={e.actor} />
            <Badge tone={e.ok ? 'ok' : 'bad'} dot>{e.ok ? 'Confirmed' : 'Refused by the contract'}</Badge>
          </div>
          <p className="mt-2 break-words font-mono text-[12.5px] text-ink">{e.method}<span className="text-ink-2">({e.args})</span></p>
          {!e.ok && <p className="mt-1.5 rounded-md bg-surface/70 px-2 py-1 font-mono text-[12px] text-bad">{e.message}</p>}
        </motion.div>
      ))}
    </div>
  );
}

/** Shows what each party's Actions panel would offer right now, using the app's real guard logic. */
export function CanDo({ loan, claim, now }: { loan: Loan; claim: Claim | null; now: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="demo-cando">
      {(['mara', 'theo'] as const).map((who) => {
        const list = actionsFor(loan, claim, PERSONAS[who].address, now).filter((a) => a.enabled);
        return (
          <div key={who} className="rounded-xl border border-line bg-surface p-3.5">
            <PersonaTag id={who} />
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Actions panel offers</p>
            {list.length === 0 ? (
              <p className="mt-1 text-sm text-muted">{loan.status === 'settled' || loan.status === 'cancelled' ? 'Nothing: the loan is over. Withdraw credit from Account.' : 'Nothing right now. Waiting on the other side or the clock.'}</p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {list.map((a) => <li key={a.id} className="rounded-full border border-cobalt/25 bg-cobalt-50 px-2.5 py-0.5 text-[12px] font-medium text-cobalt">{a.label}</li>)}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DocViewer({ name, url, text, hash }: { name: string; url: string; text: string; hash: string | null }) {
  const lines = text.replace(/\n$/, '').split('\n');
  return (
    <div className="overflow-hidden rounded-xl border border-line-strong bg-[#14141F]" data-testid="demo-doc">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-[11.5px] text-white/60">
        <span className="inline-flex items-center gap-2"><Icon name="doc" size={14} /> {name}</span>
        <span className="truncate font-mono">{url}</span>
      </div>
      <pre className="max-h-64 overflow-auto p-4 text-[12.5px] leading-6 text-[#E8E6F2]">
        {lines.map((l, i) => (
          <span key={i} className="block whitespace-pre-wrap break-words pl-8 -indent-8"><span className="mr-3 inline-block w-5 select-none text-right text-white/30">{i + 1}</span>{l || ' '}</span>
        ))}
      </pre>
      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-white/5 px-4 py-2.5 text-[12px] text-white/70">
        <Icon name="hash" size={14} className="text-brass" /> SHA-256
        {hash ? <span className="break-all font-mono text-[#F4D893]">{hash}</span> : <HashSpinner />}
      </div>
    </div>
  );
}

/** Shows that a one-character edit produces an unrelated hash. */
export function TamperDemo({ original, originalHash, sha }: { original: string; originalHash: string; sha: (t: string) => Promise<string> }) {
  const [on, setOn] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    void sha(original.replace('no dents', 'no dent')).then((h) => live && setEdited(h));
    return () => {
      live = false;
    };
  }, [on, original, sha]);
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">Try it: change one character</p>
        <button type="button" onClick={() => setOn((v) => !v)} className="btn-secondary btn-sm" aria-pressed={on}>{on ? 'Undo the edit' : 'Delete the “s” in “dents”'}</button>
      </div>
      <div className="mt-3 grid gap-2 text-[12.5px]">
        <div><span className="text-muted">Committed on-chain</span><div className="mt-1"><HashChip hash={originalHash} full /></div></div>
        {on && (
          <div>
            <span className="text-muted">What validators would compute from the edited file</span>
            <div className="mt-1">{edited ? <HashChip hash={edited} full /> : <HashSpinner />}</div>
            <p className="mt-2 font-semibold text-bad">Completely different. They would find “hash mismatch”, and an owner who committed that file would lose the stake.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------ validators
function useStaged(total: number, interval = 1000) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= total) return;
    const id = setTimeout(() => setN((v) => v + 1), interval);
    return () => clearTimeout(id);
  }, [n, total, interval]);
  return n;
}

const LABEL_TONE = { damaged: 'bad', not_damaged: 'ok', unclear: 'warn' } as const;

function Votes({ o, disputed }: { o: Observation; disputed: number[] }) {
  if (o.kind === 'failure') return <Badge tone="warn">owner document unreachable</Badge>;
  if (o.kind === 'evidence_issue') return <Badge tone="bad">{o.party} hash mismatch</Badge>;
  return (
    <span className="flex flex-wrap gap-1">
      {o.analysis.ownerInstructionAttempt === 'yes' && <Badge tone="bad">owner instruction attempt</Badge>}
      {disputed.map((n, i) => (
        <Badge key={n} tone={LABEL_TONE[o.analysis.items[i]]}>I{n} {o.analysis.items[i].replace('_', ' ')}</Badge>
      ))}
    </span>
  );
}

function CallBlock({ call, index, disputed, phase, hasHolder }: { call: ReviewCall; index: number; disputed: number[]; phase: number; hasHolder: boolean }) {
  const o = call.observation;
  const docs: { label: string; ok: boolean; note: string }[] = [
    { label: 'Inventory (owner)', ok: !(o.kind === 'failure'), note: o.kind === 'failure' ? 'no response, treated as unavailable' : 'hash matches' },
    { label: 'Inspection report (owner)', ok: !(o.kind === 'evidence_issue' && o.party === 'owner') && o.kind !== 'failure', note: o.kind === 'evidence_issue' && o.party === 'owner' ? 'bytes differ from the committed hash' : o.kind === 'failure' ? 'not reached' : 'hash matches' },
  ];
  if (hasHolder) docs.push({ label: 'Condition report (holder)', ok: o.kind === 'analysis', note: o.kind === 'analysis' ? 'hash matches' : 'not reached' });
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold text-ink">Review call {index + 1}</p>
      <ul className="mt-3 space-y-1.5">
        {docs.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2 text-[13px]" style={{ opacity: phase >= 1 ? 1 : 0.35, transition: `opacity .4s ${i * 0.2}s` }}>
            {phase >= 1 ? <Icon name={d.ok ? 'check' : 'close'} size={15} className={d.ok ? 'text-ok' : 'text-bad'} /> : <span className="h-3.5 w-3.5 animate-pulse rounded-full bg-line-strong" />}
            <span className="font-medium text-ink">{d.label}</span>
            <span className="text-muted">{phase >= 1 ? d.note : 'fetching…'}</span>
          </li>
        ))}
      </ul>
      {phase >= 2 && (
        <div className="mt-4 grid gap-1.5 sm:grid-cols-2" data-testid="demo-votes">
          {[1, 2, 3, 4, 5].map((v) => (
            <motion.div key={v} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: v * 0.1 }} className="rounded-lg border border-line bg-paper-2/60 px-2.5 py-1.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Validator {v}</p>
              <Votes o={o} disputed={disputed} />
            </motion.div>
          ))}
        </div>
      )}
      {phase >= 3 && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`mt-4 rounded-lg border px-3 py-2.5 text-sm ${call.decisive ? 'border-ok/30 bg-ok-50' : 'border-warn/30 bg-warn-50'}`}>
          <p className="font-semibold text-ink">{call.decisive ? 'Consensus: the same result from every validator' : 'Consensus on a non-decisive result'}</p>
          <p className="text-ink-2">{call.title}</p>
          <p className="mt-0.5 text-xs text-muted">{call.detail}</p>
        </motion.div>
      )}
    </div>
  );
}

export function ValidatorPanel({ frame }: { frame: Frame }) {
  const calls = frame.reviewCalls;
  const total = calls.length * 4;
  const phase = useStaged(total, 1050);
  const hasHolder = !!frame.loan?.holderReportUrl;
  const done = calls.length > 0 && phase >= total;
  const reviewing = calls.length > 0 && !done;
  if (calls.length === 0) {
    return <div className="rounded-xl border border-line bg-paper-2/60 p-5 text-sm text-muted" data-testid="demo-validators">Nothing is disputed, so validators are not needed.</div>;
  }
  const itemNums = frame.claim?.disputedItems ?? [];
  return (
    <div className="space-y-4" data-testid="demo-validators">
      <div className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4">
        <OrbitSpinner size={reviewing ? 92 : 64} />
        <div>
          <p className="font-display text-lg font-semibold text-ink">{reviewing ? 'Validators are reading the committed documents…' : 'Consensus reached'}</p>
          <p className="text-sm text-muted">Disputed items: {itemNums.map((n) => `I${n}`).join(', ') || '—'}. No amount is ever shown to the model.</p>
        </div>
      </div>
      {calls.map((c, i) => (phase >= i * 4 ? <CallBlock key={i} call={c} index={i} disputed={itemNums} phase={phase - i * 4} hasHolder={hasHolder} /> : null))}
    </div>
  );
}

export function ClockCard({ from, to }: { from: number; to: number }) {
  const [shown, setShown] = useState(from);
  useEffect(() => {
    setShown(from);
    let raf = 0;
    const start = performance.now();
    const run = (now: number) => {
      const p = Math.min(1, (now - start) / 2600);
      setShown(from + (to - from) * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);
  const pct = to === from ? 100 : Math.round(((shown - from) / (to - from)) * 100);
  return (
    <div className="rounded-xl border border-line bg-surface p-4" data-testid="demo-clock">
      <div className="flex items-center justify-between">
        <span className="font-mono text-sm text-muted">{clockLabel(from)}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-cobalt-50 px-3 py-1 text-xs font-semibold text-cobalt"><Icon name="clock" size={13} /> +{fmtDuration(to - from)}</span>
        <span className="font-mono text-sm text-muted">{clockLabel(to)}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-3/70"><div className="h-full rounded-full bg-cobalt" style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 text-center font-display text-2xl font-semibold text-ink">{clockLabel(Math.round(shown))}</p>
      <p className="text-center text-xs text-muted">Simulated clock. The real contract reads the time of the block that carries each transaction.</p>
    </div>
  );
}
