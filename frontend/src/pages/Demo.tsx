import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DemoVideo } from '../components/DemoVideo';
import { Icon } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import { PageLoader } from '../components/Spinners';
import { Deadlines, ItemTable, LoanTimeline, StatusBadge } from '../components/loan/LoanParts';
import { AddressChip, Badge, Button, Callout, Card, PageHeader } from '../components/ui';
import { CLAIMED_ITEMS, DEFAULT_CHOICES, DEMO_URLS, ITEMS, PERSONAS, STEPS, VERDICTS, buildFrames, makeDocs } from '../demo/script';
import type { Choices, DocHashes, Frame, StepMeta } from '../demo/script';
import { Avatar, CanDo, ClockCard, DocViewer, EventLog, LedgerPanel, PersonaTag, TamperDemo, TxCard, ValidatorPanel, clockLabel } from '../demo/parts';
import { formatGen } from '../lib/format';
import { sha256Text } from '../lib/hash';

/** Where each step happens in the real app, so the demo doubles as a user guide. */
const IN_APP: Record<string, { where: string; todo: string; to: string }> = {
  meet: { where: 'Header → Connect wallet', todo: 'Pick your wallet from the EIP-6963 list and switch to Studionet if the banner asks.', to: '/docs/network' },
  inventory: { where: 'New offer → 3 · Inventory document', todo: 'Edit the items, download inventory.md, host it, paste its URL and press “Verify URL matches hash”.', to: '/new' },
  'fund-owner': { where: 'Account → Deposit credit', todo: 'Enter the amount of GEN and confirm in your wallet.', to: '/account' },
  open: { where: 'New offer → Review & open offer', todo: 'Fill the five sections, check the checklist on the right, review and confirm.', to: '/new' },
  'fund-holder': { where: 'Account → Deposit credit', todo: 'The holder tops up credit to at least the deposit (the loan page offers a one-click top-up).', to: '/account' },
  accept: { where: 'Loan page → Actions → Accept & lock deposit', todo: 'Open the loan link the owner sent you, read the inventory, then accept.', to: '/loans' },
  'loan-period': { where: 'Loan page → Deadlines', todo: 'The deadline card shows every window; buttons that the contract would refuse are disabled with a reason.', to: '/docs/lifecycle' },
  'hand-back': { where: 'Loan page → Actions → Hand back', todo: 'Optionally attach a condition report: paste its URL and hash, or choose the file to hash it.', to: '/loans' },
  claim: { where: 'Loan page → Actions → File a claim', todo: 'Tick the items, attach your inspection report and confirm.', to: '/loans' },
  respond: { where: 'Loan page → Actions → Respond to claim', todo: 'Tick only the items you agree are damaged. You can respond once.', to: '/loans' },
  review: { where: 'Loan page → Actions → Request validator review', todo: 'Either party can request it; the claim panel then shows the ruling or the reason nothing was decided.', to: '/docs/review' },
  settle: { where: 'Loan page → Actions → Settle claim', todo: 'Anyone can press it once there is a ruling or the window has ended.', to: '/loans' },
  withdraw: { where: 'Account → Withdraw all credit', todo: 'Moves your credit back to your wallet in one transfer.', to: '/account' },
  recap: { where: 'Everything is documented', todo: 'Read the docs, try the tools, then open a real offer.', to: '/docs/overview' },
};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const SPEEDS = [0.5, 1, 1.5, 2, 4];

function useDemoState() {
  const [params] = useSearchParams();
  const [choices, setChoices] = useState<Choices>(DEFAULT_CHOICES);
  const [hashes, setHashes] = useState<DocHashes | null>(null);
  const docs = useMemo(() => makeDocs(), []);
  const [index, setIndex] = useState(() => clamp(Number(params.get('step')) || 0, 0, STEPS.length - 1));
  const [playing, setPlaying] = useState(() => params.get('autoplay') === '1');
  const [speed, setSpeed] = useState(() => (SPEEDS.includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1));

  useEffect(() => {
    let live = true;
    void Promise.all([sha256Text(docs.inventory), sha256Text(docs.ownerReport), sha256Text(docs.holderReport)]).then(([inventory, ownerReport, holderReport]) => {
      if (live) setHashes({ inventory, ownerReport, holderReport });
    });
    return () => {
      live = false;
    };
  }, [docs]);

  const frames = useMemo(() => (hashes ? buildFrames(choices, hashes) : null), [hashes, choices]);
  const last = STEPS.length - 1;

  useEffect(() => {
    if (!playing || !frames) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setIndex((i) => Math.min(last, i + 1)), STEPS[index].duration / speed);
    return () => clearTimeout(id);
  }, [playing, index, speed, frames, last]);

  const go = useCallback((i: number) => setIndex(clamp(i, 0, last)), [last]);
  return { choices, setChoices, hashes, docs, frames, index, go, playing, setPlaying, speed, setSpeed, last };
}

// ------------------------------------------------------------------------------------ pieces
function Controls({ s }: { s: ReturnType<typeof useDemoState> }) {
  const atEnd = s.index >= s.last;
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 shadow-card sm:p-4" role="group" aria-label="Demo controls">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Button onClick={() => { if (atEnd) s.go(0); s.setPlaying(!s.playing || atEnd); }} className="min-w-[8.5rem]" data-testid="demo-play" disabled={!s.frames}>
          <Icon name={s.playing && !atEnd ? 'pause' : 'play'} size={s.playing && !atEnd ? 16 : 14} />
          {atEnd ? 'Watch again' : s.playing ? 'Pause' : s.index === 0 ? 'Play the demo' : 'Resume'}
        </Button>
        <Button variant="secondary" aria-label="Previous step" onClick={() => { s.setPlaying(false); s.go(s.index - 1); }} disabled={s.index === 0} data-testid="demo-prev"><Icon name="skipPrev" size={15} /></Button>
        <Button variant="secondary" aria-label="Next step" onClick={() => { s.setPlaying(false); s.go(s.index + 1); }} disabled={atEnd} data-testid="demo-next"><Icon name="skipNext" size={15} /></Button>
        <Button variant="ghost" onClick={() => { s.setPlaying(false); s.go(0); }} disabled={s.index === 0}><Icon name="undo" size={15} /> Restart</Button>
        <div className="ml-auto flex items-center gap-2 text-sm text-muted">
          <label htmlFor="demo-speed">Speed</label>
          <select id="demo-speed" className="input !w-[5.5rem] !py-1.5" value={s.speed} onChange={(e) => s.setSpeed(Number(e.target.value))}>
            {SPEEDS.map((v) => <option key={v} value={v}>{v}×</option>)}
          </select>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5" role="tablist" aria-label="Steps">
        {STEPS.map((st, i) => (
          <button key={st.id} type="button" role="tab" aria-selected={i === s.index} aria-label={`Step ${i + 1}: ${st.title}`} title={`${i + 1}. ${st.title}`} onClick={() => { s.setPlaying(false); s.go(i); }} className="group h-6 flex-1">
            <span className={`block h-1.5 rounded-full transition-all group-hover:h-2.5 ${i < s.index ? 'bg-cobalt' : i === s.index ? 'bg-brass' : 'bg-line-strong'}`} />
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted" data-testid="demo-progress">Step {s.index + 1} of {STEPS.length} · use ← → to move</p>
    </div>
  );
}

function StepRail({ s }: { s: ReturnType<typeof useDemoState> }) {
  return (
    <nav aria-label="Demo steps" className="hidden lg:block">
      <ol className="relative space-y-1 border-l border-line pl-4">
        {STEPS.map((st, i) => {
          const state = i < s.index ? 'done' : i === s.index ? 'current' : 'todo';
          return (
            <li key={st.id} className="relative">
              <span className={`absolute -left-[22px] top-3 h-2.5 w-2.5 rounded-full border-2 ${state === 'done' ? 'border-cobalt bg-cobalt' : state === 'current' ? 'border-brass bg-surface shadow-[0_0_0_4px_rgb(var(--brass)/0.18)]' : 'border-line-strong bg-surface'}`} />
              <button type="button" onClick={() => { s.setPlaying(false); s.go(i); }} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition ${state === 'current' ? 'bg-cobalt-50 font-semibold text-cobalt' : 'text-ink-2 hover:bg-paper-2'}`} aria-current={state === 'current' ? 'step' : undefined}>
                <Avatar id={st.actor === 'anyone' ? 'anyone' : st.actor} size={22} />
                <span className="min-w-0 flex-1 leading-snug">{st.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Narrative({ meta, frame, index }: { meta: StepMeta; frame: Frame; index: number }) {
  const inApp = IN_APP[meta.id];
  return (
    <Card ruled className="card-pad">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PersonaTag id={meta.actor} />
        <span className="flex items-center gap-2">
          {meta.call && <code className="rounded-md border border-line bg-paper-2 px-2 py-0.5 font-mono text-[12px] text-ink">{meta.call}</code>}
          <Badge tone="neutral">Step {index + 1}/{STEPS.length}</Badge>
        </span>
      </div>
      <h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-[2rem]" data-testid="demo-title">{meta.title}</h2>
      <p className="mt-2 text-[16.5px] leading-relaxed text-ink-2">{meta.lead}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-brass/30 bg-brass-50 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brass-600"><Icon name="shield" size={13} /> What the contract guarantees</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{meta.why}</p>
          {meta.docs && <Link to={meta.docs.to} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-cobalt hover:underline">{meta.docs.label} <Icon name="arrowRight" size={12} /></Link>}
        </div>
        {inApp && (
          <div className="rounded-xl border border-cobalt/20 bg-cobalt-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cobalt"><Icon name="wallet" size={13} /> In the real app</p>
            <p className="mt-1 text-sm font-semibold text-ink">{inApp.where}</p>
            <p className="text-sm leading-relaxed text-ink-2">{inApp.todo}</p>
            <Link to={inApp.to} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-cobalt hover:underline">Open it <Icon name="arrowRight" size={12} /></Link>
          </div>
        )}
      </div>
      {frame.note && (
        <motion.p key={`${index}-${frame.note}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="mt-4 border-l-2 border-cobalt pl-3 text-[15px] leading-relaxed text-ink" data-testid="demo-note">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-cobalt">Result</span> {frame.note}
        </motion.p>
      )}
    </Card>
  );
}

function MockWindow({ title, who, children }: { title: string; who: 'mara' | 'theo' | 'validators' | 'anyone'; children: React.ReactNode }) {
  const address = PERSONAS[who].address;
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-paper shadow-lift">
      <div className="flex items-center gap-3 border-b border-line bg-paper-2 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden><i className="h-2.5 w-2.5 rounded-full bg-bad/60" /><i className="h-2.5 w-2.5 rounded-full bg-brass/70" /><i className="h-2.5 w-2.5 rounded-full bg-ok/60" /></span>
        <span className="flex min-w-0 flex-1 items-center gap-2 rounded-md bg-surface px-3 py-1 text-xs text-muted"><Icon name="lock" size={12} /> <span className="truncate">handback · {title}</span></span>
        <span className="hidden items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-xs sm:inline-flex"><Avatar id={who} size={20} /> {PERSONAS[who].name}{address && <span className="font-mono text-muted">{address.slice(0, 6)}…{address.slice(-4)}</span>}</span>
      </div>
      <div className="space-y-5 p-4 sm:p-5">{children}</div>
    </div>
  );
}

function LoanView({ frame }: { frame: Frame }) {
  if (!frame.loan) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-mono text-xs text-muted">{frame.loan.loanId}</p><p className="font-display text-xl font-semibold text-ink">{frame.loan.title}</p></div>
        <StatusBadge status={frame.loan.status} />
      </div>
      <div className="rounded-xl border border-line bg-surface p-4"><LoanTimeline loan={frame.loan} claim={frame.claim} /></div>
      <ItemTable loan={frame.loan} claim={frame.claim} />
      <Deadlines loan={frame.loan} claim={frame.claim} now={frame.now} />
      <CanDo loan={frame.loan} claim={frame.claim} now={frame.now} />
    </div>
  );
}

function Intro() {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {(['mara', 'theo', 'validators'] as const).map((id) => (
          <div key={id} className="rounded-xl border border-line bg-surface p-4">
            <Avatar id={id} size={44} />
            <p className="mt-3 font-display text-xl font-semibold">{PERSONAS[id].name} <span className="text-sm font-normal text-muted">· {PERSONAS[id].role}</span></p>
            <p className="mt-1 text-sm text-muted">{PERSONAS[id].blurb}</p>
            {PERSONAS[id].address && <div className="mt-2"><AddressChip address={PERSONAS[id].address as string} link={false} /></div>}
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="eyebrow mb-2">The kit</p>
        <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {ITEMS.map((it, i) => <li key={it.name} className="flex items-center gap-2 text-[15px]"><span className="grid h-6 w-8 place-items-center rounded bg-cobalt-50 font-display text-sm font-semibold text-cobalt">I{i + 1}</span>{it.name}</li>)}
        </ul>
      </div>
    </div>
  );
}

function Recap({ frame }: { frame: Frame }) {
  const loan = frame.loan;
  const rows = [
    { who: 'mara' as const, text: `Received ${loan ? formatGen(loan.deductedWei + loan.stakeWei - loan.stakeForfeitedWei, 18) : '—'} GEN (deductions plus stake)` },
    { who: 'theo' as const, text: `Received ${loan ? formatGen(loan.returnedWei + loan.stakeForfeitedWei, 18) : '—'} GEN (deposit minus deductions)` },
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {rows.map((r) => (
          <div key={r.who} className="rounded-xl border border-line bg-surface p-4"><PersonaTag id={r.who} /><p className="mt-2 text-sm text-ink-2">{r.text}</p></div>
        ))}
        <div className="rounded-xl border border-line bg-surface p-4"><p className="flex items-center gap-2 text-sm font-semibold"><LogoMark size={26} simple /> The contract</p><p className="mt-2 text-sm text-ink-2">Holds {formatGen(frame.accounting.contractBalance, 18)} GEN. Every wei was accounted for at every step.</p></div>
      </div>
      <ul className="space-y-2 rounded-xl border border-line bg-surface p-4 text-[15px] text-ink-2">
        {['The caps were fixed before the loan; the model never saw an amount.', 'Only the disputed items ever reached validators.', 'Every refusal came with the contract\'s exact reason.', 'Settlement moved numbers on a ledger; each party withdrew their own credit.'].map((t) => (
          <li key={t} className="flex gap-2"><Icon name="check" size={17} className="mt-1 shrink-0 text-ok" />{t}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link to="/new" className="btn-primary"><Icon name="plus" size={16} /> Open a real offer</Link>
        <Link to="/docs/quickstart" className="btn-secondary">Quickstart guide</Link>
        <Link to="/tools" className="btn-secondary">Evidence tools</Link>
      </div>
    </div>
  );
}

function ChoicePanel({ s }: { s: ReturnType<typeof useDemoState> }) {
  const { choices, setChoices } = s;
  const custom = choices.verdict !== DEFAULT_CHOICES.verdict || choices.accept.join() !== DEFAULT_CHOICES.accept.join();
  const toggle = (n: number) => {
    s.setPlaying(false);
    setChoices({ ...choices, accept: choices.accept.includes(n) ? choices.accept.filter((x) => x !== n) : [...choices.accept, n].sort() });
    s.go(9);
  };
  return (
    <Card className="card-pad" data-testid="demo-choices">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-semibold">Try a different outcome</h3>
          <p className="mt-1 text-sm text-muted">Change what Theo accepts or what the validators find. The whole story replays from the start with the contract&apos;s own rules.</p>
        </div>
        {custom && <Button small variant="ghost" onClick={() => { s.setChoices(DEFAULT_CHOICES); s.go(9); }}>Reset to the default story</Button>}
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <div>
          <p className="label">Theo accepts these claimed items</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Items Theo accepts">
            {CLAIMED_ITEMS.map((n) => {
              const on = choices.accept.includes(n);
              return <button key={n} type="button" aria-pressed={on} onClick={() => toggle(n)} className={`h-10 w-14 rounded-lg border font-display text-lg font-semibold transition ${on ? 'border-cobalt bg-cobalt text-white' : 'border-line-strong bg-surface text-ink-2 hover:border-cobalt/50'}`} data-testid={`accept-${n}`}>I{n}</button>;
            })}
          </div>
          <p className="hint mt-2">Accept all four and nothing is disputed: the loan settles without validators.</p>
        </div>
        <fieldset>
          <legend className="label">Validators find…</legend>
          <div className="space-y-1.5">
            {VERDICTS.map((v) => (
              <label key={v.id} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${choices.verdict === v.id ? 'border-cobalt bg-cobalt-50' : 'border-line hover:border-line-strong'}`}>
                <input type="radio" name="verdict" className="mt-1 accent-[#110FFF]" checked={choices.verdict === v.id} onChange={() => { s.setPlaying(false); setChoices({ ...choices, verdict: v.id }); s.go(10); }} data-testid={`verdict-${v.id}`} />
                <span><span className="font-semibold text-ink">{v.label}</span><span className="block text-xs text-muted">{v.blurb}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </Card>
  );
}

function Stage({ s, frame }: { s: ReturnType<typeof useDemoState>; frame: Frame }) {
  const meta = STEPS[s.index];
  const prev = s.frames && s.index > 0 ? s.frames[s.index - 1] : null;
  const who = meta.actor === 'validators' ? 'validators' : meta.id === 'withdraw' ? 'mara' : meta.actor;
  const stepTitle = frame.loan ? `loan ${frame.loan.loanId}` : meta.id === 'inventory' ? 'new offer' : 'welcome';
  return (
    <motion.div key={`${s.index}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-5">
      <Narrative meta={meta} frame={frame} index={s.index} />
      <MockWindow title={stepTitle} who={who}>
        {meta.kind === 'intro' && <Intro />}
        {meta.kind === 'document' && s.hashes && (
          <>
            <DocViewer name="inventory.md" url={DEMO_URLS.inventory} text={s.docs.inventory} hash={s.hashes.inventory} />
            <TamperDemo original={s.docs.inventory} originalHash={s.hashes.inventory} sha={sha256Text} />
          </>
        )}
        {meta.kind === 'time' && prev && <ClockCard from={prev.now} to={frame.now} />}
        {meta.kind === 'time' && <TxCard events={frame.stepEvents} />}
        {meta.kind === 'tx' && <TxCard events={frame.stepEvents} />}
        {meta.kind === 'review' && <ValidatorPanel frame={frame} key={`${s.choices.verdict}-${s.choices.accept.join()}`} />}
        {meta.kind === 'recap' && <Recap frame={frame} />}
        {meta.kind === 'tx' && meta.id === 'open' && s.hashes && <DocViewer name="inventory.md" url={DEMO_URLS.inventory} text={s.docs.inventory} hash={s.hashes.inventory} />}
        {meta.kind === 'tx' && meta.id === 'hand-back' && s.hashes && <DocViewer name="condition-report.md" url={DEMO_URLS.holderReport} text={s.docs.holderReport} hash={s.hashes.holderReport} />}
        {meta.kind === 'tx' && meta.id === 'claim' && s.hashes && <DocViewer name="return-inspection.md" url={DEMO_URLS.ownerReport} text={s.docs.ownerReport} hash={s.hashes.ownerReport} />}
        {meta.kind !== 'intro' && meta.kind !== 'document' && meta.kind !== 'recap' && <LoanView frame={frame} />}
      </MockWindow>
    </motion.div>
  );
}

export default function Demo() {
  const s = useDemoState();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === 'ArrowRight') { s.setPlaying(false); s.go(s.index + 1); }
      if (e.key === 'ArrowLeft') { s.setPlaying(false); s.go(s.index - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);

  const frame = s.frames?.[s.index] ?? null;
  return (
    <>
      <PageHeader
        eyebrow="Interactive demo"
        title="Watch a whole loan, start to finish"
        lead="Mara lends a photo kit to Theo, they disagree about four items, and validators settle the three that stay disputed. Press play, or step through at your own pace and try other outcomes."
        actions={<Link to="/docs/quickstart" className="btn-secondary"><Icon name="book" size={16} /> Quickstart guide</Link>}
      />
      <div className="container-page space-y-6 py-8">
        <DemoVideo />
        <Callout tone="tip" title="This is a simulation">
          No wallet, no network and no GEN are involved. Every number, deadline and refusal comes from a TypeScript model of the contract&apos;s rules (checked against the figures in the contract&apos;s own live test report). The people, addresses and links are made up for the demo. <Link to="/docs/security" className="font-semibold text-cobalt underline">What is and is not verified</Link>.
        </Callout>
        <Controls s={s} />
        {!frame ? (
          <PageLoader label="Preparing the demo…" hint="Hashing the example documents in your browser." />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-24 lg:self-start"><StepRail s={s} />
              <label className="label lg:hidden" htmlFor="demo-jump">Jump to step</label>
              <select id="demo-jump" className="input lg:hidden" value={s.index} onChange={(e) => { s.setPlaying(false); s.go(Number(e.target.value)); }}>
                {STEPS.map((st, i) => <option key={st.id} value={i}>{i + 1}. {st.title}</option>)}
              </select>
            </aside>
            <div className="min-w-0 space-y-6">
              <Stage s={s} frame={frame} />
              <p className="flex items-center gap-2 text-xs text-muted"><Icon name="clock" size={13} /> Simulated time: <strong className="font-mono text-ink">{clockLabel(frame.now)}</strong></p>
              <LedgerPanel frame={frame} />
              <EventLog events={frame.events} />
              <ChoicePanel s={s} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
