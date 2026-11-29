import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import { Badge, Callout, Card, ExternalLink, LinkButton, Reveal, SectionTitle, Skeleton, Stat } from '../components/ui';
import { CONTRACT_ADDRESS, CONTRACT_VERSION, LINKS } from '../lib/config';
import { formatGen } from '../lib/format';
import { fetchAccounting, fetchLoanCount, useAsync } from '../lib/hooks';
import { useWallet } from '../lib/wallet/WalletContext';

const EXAMPLE_ITEMS = [
  { n: 1, name: 'Camera body', cap: '0.0004' },
  { n: 2, name: '24-70mm lens', cap: '0.0003' },
  { n: 3, name: 'Carbon tripod', cap: '0.00025' },
  { n: 4, name: 'Flash unit', cap: '0.0002' },
  { n: 5, name: 'Camera bag', cap: '0.00015' },
];

const STEPS = [
  { icon: 'doc', title: 'Commit the inventory', text: 'The owner lists up to eight numbered items (I1…I8), fixes a deduction cap for each, and commits the document by SHA-256. Only the hash goes on-chain.' },
  { icon: 'lock', title: 'Lock a deposit', text: 'One named holder accepts by quoting the same hash and locking a deposit that covers every cap. Terms are now immutable. The owner has locked a stake too.' },
  { icon: 'undo', title: 'Hand it back', text: 'The holder returns the property and may commit its own condition report right then, before any claim exists, so it cannot be tailored to one.' },
  { icon: 'scale', title: 'Claim, accept or dispute', text: 'The owner may claim specific items with a hash-committed report. The holder accepts any subset at once; whatever is left is disputed and goes to validators.' },
  { icon: 'coin', title: 'Settle and withdraw', text: 'Every outcome is bookkeeping on a pull-payment ledger. Each party later withdraws only their own credit, in a single transfer.' },
] as const;

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.55]" style={{ backgroundImage: 'radial-gradient(60rem 28rem at 85% -10%, rgb(var(--cobalt) / 0.10), transparent 60%), radial-gradient(40rem 24rem at -5% 110%, rgb(var(--brass) / 0.16), transparent 60%)' }} />
      <div className="container-page relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:py-24">
        <div>
          <Reveal>
            <p className="eyebrow mb-5 inline-flex items-center gap-2"><span className="h-px w-8 bg-brass" /> Deposit escrow on GenLayer</p>
            <h1 className="text-[2.7rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl">
              Lend it. Get it <span className="relative whitespace-nowrap text-cobalt">handed back<svg aria-hidden viewBox="0 0 300 14" className="absolute -bottom-2 left-0 h-3 w-full text-brass" preserveAspectRatio="none"><path d="M2 9c60-8 120-8 296-2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></span>.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-2">
              Handback is an itemized deposit for borrowed or rented property. Every item carries a deduction cap agreed <em>before</em> the loan, the evidence is committed by hash, and GenLayer validators judge only the items that are actually disputed. Money follows deterministic code, never model prose.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="mt-9 flex flex-wrap gap-3">
              <LinkButton to="/new"><Icon name="plus" size={16} /> Open a loan offer</LinkButton>
              <LinkButton to="/demo" variant="secondary"><Icon name="play" size={14} /> Watch the demo</LinkButton>
              <LinkButton to="/docs/overview" variant="ghost">Read the docs <Icon name="arrowRight" size={15} /></LinkButton>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={15} className="text-ok" /> 127/127 live checks passed</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="check" size={15} className="text-ok" /> 273 Direct Mode tests</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="globe" size={15} className="text-cobalt" /> Studionet</span>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.15} className="relative mx-auto w-full max-w-md">
          <div className="relative">
            <div className="absolute -left-6 -top-6 hidden sm:block" style={{ animation: 'hb-float 7s ease-in-out infinite' }} aria-hidden>
              <LogoMark size={76} spin />
            </div>
            <Card ruled className="card-pad relative sm:ml-10 sm:mt-6">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Example inventory</p>
                <Badge tone="brass">illustration</Badge>
              </div>
              <h3 className="mt-2 text-2xl font-semibold">Photo kit, one weekend</h3>
              <ul className="mt-4 divide-y divide-line">
                {EXAMPLE_ITEMS.map((it, i) => (
                  <li key={it.n} className="flex animate-fade-up items-center gap-3 py-2.5" style={{ animationDelay: `${0.25 + i * 0.08}s` }}>
                    <span className="grid h-7 w-9 place-items-center rounded-md bg-cobalt-50 font-display text-sm font-semibold text-cobalt">I{it.n}</span>
                    <span className="flex-1 text-[15px]">{it.name}</span>
                    <span className="font-mono text-xs text-muted">cap {it.cap}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-paper-2 px-3.5 py-2.5 text-sm">
                <span className="text-muted">Caps total</span>
                <span className="font-mono font-semibold">0.0014 GEN</span>
              </div>
              <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-muted">
                <Icon name="hash" size={13} className="text-brass" /> 0x7be1…c04d <span className="text-line-strong">·</span> committed by SHA-256
              </div>
            </Card>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function LiveStats() {
  const count = useAsync(() => fetchLoanCount(), []);
  const acct = useAsync(() => fetchAccounting(), []);
  const failed = !!count.error && !!acct.error;
  const val = (loading: boolean, v: string | null) => (v != null ? v : loading ? <Skeleton className="inline-block h-8 w-20 align-middle" /> : '—');
  return (
    <section className="container-page -mt-px py-12">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Live from the contract</p>
        <div className="flex items-center gap-3 text-xs text-muted">
          {failed && <span className="text-warn">Studionet did not answer. <button type="button" className="font-semibold text-cobalt underline" onClick={() => { count.reload(); acct.reload(); }}>Retry</button></span>}
          <ExternalLink href={LINKS.contractExplorer} className="font-semibold text-cobalt hover:underline">Contract on explorer <Icon name="external" size={12} /></ExternalLink>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="list" label="Loans opened" value={val(count.loading, count.data != null ? String(count.data) : null)} sub="Every offer ever created" />
        <Stat icon="lock" label="Deposits locked" value={val(acct.loading, acct.data ? formatGen(acct.data.totalLockedDeposits) : null)} sub="GEN held for active loans" />
        <Stat icon="coin" label="Credit in ledger" value={val(acct.loading, acct.data ? formatGen(acct.data.totalCredits) : null)} sub="GEN waiting to be withdrawn" />
        <Stat icon="shield" label="Solvency" value={val(acct.loading, acct.data ? (acct.data.solvent ? 'Solvent' : 'Check') : null)} sub={acct.data ? `Balance ${formatGen(acct.data.contractBalance)} GEN` : 'Balance covers every liability'} />
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="border-y border-line bg-paper-2/50 py-20">
      <div className="container-page">
        <SectionTitle eyebrow="How it works" title="Five steps, one fixed price per item" lead="Nothing in the settlement is negotiated after the fact. The most a holder can ever lose is the caps they saw when they accepted." />
        <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <li className="card card-pad relative h-full list-none !p-5">
                <span className="absolute right-4 top-3 font-display text-5xl font-semibold text-brass/20">{i + 1}</span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-cobalt text-white shadow-sm"><Icon name={s.icon} size={20} /></span>
                <h3 className="mt-4 text-xl font-semibold leading-snug">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
        <div className="mt-8 text-center"><Link to="/docs/lifecycle" className="inline-flex items-center gap-1.5 font-semibold text-cobalt hover:underline">Read the full lifecycle <Icon name="arrowRight" size={15} /></Link></div>
      </div>
    </section>
  );
}

function Arithmetic() {
  const rows: [string, string, string?][] = [
    ['Deposit locked by the holder', '0.002', 'brass'],
    ['Caps of the claimed items I2 + I3 + I4 + I5', '0.0009'],
    ['Holder accepts I5 at once', '0.00015'],
    ['Validators rule I2 damaged, I3 and I4 not damaged', '0.0003'],
    ['Owner credited (deductions)', '0.00045', 'cobalt'],
    ['Holder credited (deposit − deductions)', '0.00155', 'ok'],
  ];
  return (
    <section className="container-page py-20">
      <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <SectionTitle eyebrow="The arithmetic" title="Validators classify. Code does the sums." lead="A model is never asked about money and no amount appears in its prompt. It answers one small question per disputed item. The payout is the sum of caps that were fixed before the loan began." />
          <ul className="mt-8 space-y-4 text-[15px] leading-relaxed text-ink-2">
            <li className="flex gap-3"><Icon name="check" size={18} className="mt-1 shrink-0 text-ok" /><span><strong className="text-ink">Only disputed items reach validators.</strong> Items the holder accepts are settled on the spot; items never claimed are never deducted.</span></li>
            <li className="flex gap-3"><Icon name="check" size={18} className="mt-1 shrink-0 text-ok" /><span><strong className="text-ink">The owner carries the burden.</strong> Without a decisive finding (budget spent, window over, evidence unreachable) nothing is deducted.</span></li>
            <li className="flex gap-3"><Icon name="check" size={18} className="mt-1 shrink-0 text-ok" /><span><strong className="text-ink">Faults are deterministic.</strong> A stake is forfeited only when committed bytes cannot be reproduced, never because of a model&apos;s opinion.</span></li>
          </ul>
        </div>
        <Reveal>
          <Card ruled className="card-pad">
            <div className="flex items-center justify-between"><p className="eyebrow">Worked example</p><Badge tone="brass">GEN</Badge></div>
            <dl className="mt-4 divide-y divide-line">
              {rows.map(([k, v, tone]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className={`text-[15px] ${tone ? 'font-semibold text-ink' : 'text-ink-2'}`}>{k}</dt>
                  <dd className={`font-mono text-[15px] font-semibold ${tone === 'cobalt' ? 'text-cobalt' : tone === 'ok' ? 'text-ok' : tone === 'brass' ? 'text-brass-600' : 'text-ink'}`}>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">Owner stake of 0.0003 GEN is returned in full. The <Link to="/demo" className="font-semibold text-cobalt underline">interactive demo</Link> plays exactly this scenario.</p>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}

const TRUST = [
  { icon: 'hash', title: 'Byte-exact evidence', text: 'Inventory and reports are fetched over HTTPS, hashed, and compared to what was committed. 30,000-byte cap, strict UTF-8, no redirects.' },
  { icon: 'scale', title: 'Bounded verdicts', text: 'Validators answer damaged, not damaged or unclear per item and must reproduce the same set to agree. Prose is stored but never compared.' },
  { icon: 'lock', title: 'Pull-payment ledger', text: 'Settlement emits no transfers, so there is no partial-failure state. Withdrawing zeroes your credit before one transfer.' },
  { icon: 'shield', title: 'Injection-aware', text: 'Quoted documents are fenced and treated as untrusted. An instruction attempt voids or deducts, depending on whose document it is.' },
  { icon: 'clock', title: 'Hard limits', text: 'At most 8 review calls and 3 assessments per claim, doubling cooldowns, a 3-day review window. Only the two parties can request one.' },
  { icon: 'eye', title: 'Open and checkable', text: `Source SHA-256 0b3f…24c2, v${CONTRACT_VERSION}. Every read on this site comes straight from the contract.` },
] as const;

function Trust() {
  return (
    <section className="border-y border-line bg-paper-2/50 py-20">
      <div className="container-page">
        <SectionTitle align="center" eyebrow="Why it can be trusted" title="Small surface, strict rules" lead="Handback is deliberately narrow: it settles one thing well and says plainly what it cannot do." />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={(i % 3) * 0.06}>
              <div className="card card-pad h-full !p-5">
                <span className="grid h-10 w-10 place-items-center rounded-lg border border-brass/40 bg-brass-50 text-brass-600"><Icon name={t.icon} size={19} /></span>
                <h3 className="mt-4 text-xl font-semibold">{t.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{t.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Callout tone="warn" title="What Handback is not" className="mx-auto mt-10 max-w-3xl">
          It is not a legal service or an insurer, and validators cannot inspect the physical object. They judge only what the committed documents establish. <Link to="/docs/security" className="font-semibold text-cobalt underline">Read the security notes.</Link>
        </Callout>
      </div>
    </section>
  );
}

function BuiltOn() {
  return (
    <section className="container-page py-20">
      <Card ruled className="overflow-hidden">
        <div className="grid items-center gap-8 p-8 sm:p-12 md:grid-cols-[1fr_auto]">
          <div>
            <p className="eyebrow mb-3">Built on</p>
            <img src="./brand/genlayer-logo.svg" alt="GenLayer" className="h-10 w-auto" />
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
              Handback is an Intelligent Contract: Python that can read the web and ask a model, with validators reaching agreement through the Equivalence Principle. It is deployed on GenLayer Studionet and this interface talks to it directly from your wallet.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <ExternalLink href={LINKS.genlayer} className="btn-secondary btn-sm">genlayer.com <Icon name="external" size={13} /></ExternalLink>
              <ExternalLink href={LINKS.contractExplorer} className="btn-secondary btn-sm">Explorer <Icon name="external" size={13} /></ExternalLink>
              <ExternalLink href={LINKS.github} className="btn-secondary btn-sm"><Icon name="github" size={14} /> Source</ExternalLink>
            </div>
          </div>
          <div className="hidden md:block" aria-hidden><div className="relative grid h-44 w-44 place-items-center rounded-full border border-line bg-paper-2"><LogoMark size={110} spin /><span className="absolute inset-0 rounded-full border border-cobalt/30" style={{ animation: 'hb-pulse-ring 3.4s ease-out infinite' }} /></div></div>
        </div>
      </Card>
    </section>
  );
}

function CallToAction() {
  const { status, openModal } = useWallet();
  return (
    <section className="container-page pb-6">
      <div className="relative overflow-hidden rounded-3xl bg-cobalt px-8 py-14 text-center text-white shadow-lift sm:px-14">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(40rem 18rem at 80% 0%, #fff3, transparent 60%), radial-gradient(30rem 16rem at 0% 100%, rgb(var(--brass) / .55), transparent 60%)' }} />
        <h2 className="relative text-4xl font-semibold leading-tight text-white sm:text-5xl">Ready to lend something?</h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/80">Walk through the demo first, then open a real offer on Studionet with two short windows to try the whole flow in minutes.</p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/demo" className="btn bg-white text-cobalt hover:bg-paper"><Icon name="play" size={14} /> Watch the demo</Link>
          {status === 'connected' ? (
            <Link to="/new" className="btn border border-white/40 text-white hover:bg-white/10"><Icon name="plus" size={16} /> Open an offer</Link>
          ) : (
            <button type="button" onClick={openModal} className="btn border border-white/40 text-white hover:bg-white/10"><Icon name="wallet" size={16} /> Connect wallet</button>
          )}
        </div>
        <p className="relative mt-6 font-mono text-[11px] text-white/60">{CONTRACT_ADDRESS}</p>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <LiveStats />
      <HowItWorks />
      <Arithmetic />
      <Trust />
      <BuiltOn />
      <CallToAction />
    </>
  );
}
