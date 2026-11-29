import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { HashSpinner } from '../components/Spinners';
import { useTx } from '../components/tx/TxContext';
import { Badge, Button, Callout, Card, HashChip, PageHeader } from '../components/ui';
import { fetchCredit, useAsync } from '../lib/hooks';
import { fmtDuration, formatGen, fromLocalInput, nowSeconds, parseGen, plural, toLocalInput } from '../lib/format';
import { MAX_DOC_BYTES, sha256Text, utf8, verifyUrlHash } from '../lib/hash';
import type { UrlVerdict } from '../lib/hash';
import { buildInventoryDoc, checkInventory } from '../lib/inventory';
import { DEFAULT_LIMITS } from '../lib/model';
import { validateAddress, validateHttpsUrl, validateLoanId, validateWindows } from '../lib/validate';
import { useWallet } from '../lib/wallet/WalletContext';

interface Row {
  name: string;
  condition: string;
  cap: string;
}

type Unit = 'minutes' | 'hours' | 'days';
interface Span {
  value: string;
  unit: Unit;
}
const UNIT_SECONDS: Record<Unit, number> = { minutes: 60, hours: 3600, days: 86400 };
const spanSeconds = (s: Span): number | null => {
  const n = Number(s.value);
  return Number.isFinite(n) && n > 0 && Number.isInteger(n * (UNIT_SECONDS[s.unit] / 60)) ? Math.round(n * UNIT_SECONDS[s.unit]) : null;
};

const SAMPLE_ROWS: Row[] = [
  { name: 'Mirrorless camera body', condition: 'no dents on the body, rear screen unscratched, shutter and buttons all work.', cap: '0.0004' },
  { name: '24-70mm zoom lens', condition: 'front and rear glass clean with no scratches, zoom ring turns smoothly, lens caps present.', cap: '0.0003' },
  { name: 'Carbon-fibre tripod', condition: 'one small paint chip on the lower left leg (already there before this loan), all leg locks hold firmly.', cap: '0.00025' },
];

const PRESETS = {
  quick: { label: 'Quick test (minutes)', accept: 25 * 60, term: 10 * 60, claim: { value: '10', unit: 'minutes' as Unit }, respond: { value: '10', unit: 'minutes' as Unit } },
  short: { label: 'Weekend (days)', accept: 24 * 3600, term: 3 * 86400, claim: { value: '1', unit: 'days' as Unit }, respond: { value: '1', unit: 'days' as Unit } },
  standard: { label: 'Standard (weeks)', accept: 3 * 86400, term: 14 * 86400, claim: { value: '7', unit: 'days' as Unit }, respond: { value: '3', unit: 'days' as Unit } },
};
type PresetId = keyof typeof PRESETS;

const randomSuffix = () => Math.random().toString(36).slice(2, 6);
const clean = (v: string) => v.split(/\s+/).filter(Boolean).join(' ');

function Section({ n, title, children, hint }: { n: number; title: string; children: ReactNode; hint?: string }) {
  return (
    <Card ruled className="card-pad">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cobalt font-display text-sm font-semibold text-white">{n}</span>
        <div>
          <h2 className="text-2xl font-semibold leading-tight">{title}</h2>
          {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-[13px] leading-snug">
      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${ok ? 'bg-ok text-white' : 'border border-line-strong text-transparent'}`}><Icon name="check" size={11} /></span>
      <span className={ok ? 'text-ink-2' : 'text-muted'}>{children}</span>
    </li>
  );
}

export default function NewLoan() {
  const wallet = useWallet();
  const tx = useTx();
  const nav = useNavigate();
  const account = wallet.status === 'connected' ? wallet.account : null;

  const [loanId, setLoanId] = useState(() => `kit-${randomSuffix()}`);
  const [holder, setHolder] = useState('');
  const [title, setTitle] = useState('Photo kit loan');
  const [summary, setSummary] = useState('Camera body, zoom lens and tripod lent for a weekend shoot.');
  const [rows, setRows] = useState<Row[]>(SAMPLE_ROWS);
  const [preamble, setPreamble] = useState('');
  const [manual, setManual] = useState(false);
  const [manualText, setManualText] = useState('');
  const [url, setUrl] = useState('');
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [deposit, setDeposit] = useState('0.002');
  const [stake, setStake] = useState('0.0003');
  const [preset, setPreset] = useState<PresetId | 'custom'>('quick');
  const [acceptBy, setAcceptBy] = useState('');
  const [returnBy, setReturnBy] = useState('');
  const [claimSpan, setClaimSpan] = useState<Span>(PRESETS.quick.claim);
  const [respondSpan, setRespondSpan] = useState<Span>(PRESETS.quick.respond);
  const [hash, setHash] = useState<string>('');
  const [now, setNow] = useState(nowSeconds());

  useEffect(() => {
    const id = setInterval(() => setNow(nowSeconds()), 15_000);
    return () => clearInterval(id);
  }, []);

  const applyPreset = (id: PresetId) => {
    const p = PRESETS[id];
    const t = nowSeconds();
    setPreset(id);
    setAcceptBy(toLocalInput(t + p.accept));
    setReturnBy(toLocalInput(t + p.accept + p.term));
    setClaimSpan(p.claim);
    setRespondSpan(p.respond);
  };
  useEffect(() => {
    applyPreset('quick');
  }, []);

  // ---- inventory document and its hash
  const generated = useMemo(
    () => buildInventoryDoc(title, rows.map((r) => ({ name: r.name, condition: r.condition })), preamble),
    [title, rows, preamble],
  );
  useEffect(() => {
    if (!manual) setManualText(generated);
  }, [generated, manual]);
  const docText = (manual ? manualText : generated).replace(/\r\n?/g, '\n').replace(/\n*$/, '\n');
  useEffect(() => {
    let live = true;
    void sha256Text(docText).then((h) => live && setHash(h));
    return () => {
      live = false;
    };
  }, [docText]);
  const docBytes = utf8(docText).length;
  const docProblems = useMemo(() => checkInventory(docText, rows.length), [docText, rows.length]);

  const credit = useAsync(account ? () => fetchCredit(account) : null, [account]);
  const have = credit.data ?? 0n;

  // ---- parse numbers
  const capValues = rows.map((r) => parseGen(r.cap));
  const capsOk = capValues.every((c) => c != null && c >= DEFAULT_LIMITS.minItemCapWei);
  const capsWei = capsOk ? (capValues as bigint[]) : [];
  const capsTotal = capsWei.reduce((a, b) => a + b, 0n);
  const depositWei = parseGen(deposit);
  const stakeWei = parseGen(stake);
  const acceptTs = fromLocalInput(acceptBy);
  const returnTs = fromLocalInput(returnBy);
  const windowErrors = validateWindows({ now, acceptBy: acceptTs, returnBy: returnTs, claimWindow: spanSeconds(claimSpan), respondWindow: spanSeconds(respondSpan) });

  const checks = {
    id: validateLoanId(loanId),
    holder: validateAddress(holder, 'holder address') ?? (account && holder.trim().toLowerCase() === account.toLowerCase() ? 'The owner cannot lend to itself.' : null),
    title: !clean(title) ? 'Add a title.' : clean(title).length > 120 ? 'The title is limited to 120 characters.' : null,
    summary: !clean(summary) ? 'Add a summary.' : clean(summary).length > 600 ? 'The summary is limited to 600 characters.' : null,
    items: rows.length < 1 || rows.length > 8 ? 'Between 1 and 8 items.' : rows.some((r) => !clean(r.name) || !clean(r.condition)) ? 'Every item needs a name and a recorded condition.' : null,
    caps: !capsOk ? 'Every cap must be a decimal GEN amount of at least 0.00001.' : null,
    deposit: depositWei == null ? 'Enter the deposit in GEN.' : depositWei < DEFAULT_LIMITS.minDepositWei ? 'The deposit must be at least 0.001 GEN.' : capsOk && capsTotal > depositWei ? 'The caps add up to more than the deposit.' : null,
    stake: stakeWei == null ? 'Enter the stake in GEN.' : stakeWei < DEFAULT_LIMITS.minStakeWei ? 'The stake must be at least 0.0001 GEN.' : null,
    doc: docBytes > MAX_DOC_BYTES ? `The inventory is ${docBytes.toLocaleString()} bytes; the limit is 30,000.` : docProblems.length ? docProblems[0] : null,
    url: validateHttpsUrl(url),
  };
  const hasShortfall = stakeWei != null && have < stakeWei;
  const allOk = Object.values(checks).every((v) => v == null) && Object.keys(windowErrors).length === 0 && !!hash && !hasShortfall && !!account && wallet.isCorrectNetwork;

  const download = () => {
    const blob = new Blob([docText], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `inventory-${loanId || 'loan'}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const submit = () => {
    if (!account || !depositWei || !stakeWei || acceptTs == null || returnTs == null) return;
    const claimSeconds = spanSeconds(claimSpan) as number;
    const respondSeconds = spanSeconds(respondSpan) as number;
    const id = loanId.trim();
    tx.run({
      title: 'Open loan offer',
      method: 'open_loan',
      args: [id, holder.trim(), clean(title), clean(summary), url.trim(), hash, rows.length, capsWei.map(String).join(','), depositWei, stakeWei, acceptTs, returnTs, claimSeconds, respondSeconds],
      summary: 'You commit the inventory hash and the per-item caps, and lock your stake from ledger credit. The holder can then accept before the deadline.',
      rows: [
        { label: 'Loan id', value: id },
        { label: 'Holder', value: <span className="font-mono text-xs">{holder.trim()}</span> },
        { label: 'Items / caps total', value: `${rows.length} / ${formatGen(capsTotal)} GEN` },
        { label: 'Deposit required', value: `${formatGen(depositWei)} GEN` },
        { label: 'Your stake (locked)', value: `${formatGen(stakeWei)} GEN` },
        { label: 'Inventory hash', value: <span className="font-mono text-xs">{hash.slice(0, 18)}…</span> },
        { label: 'Accept by', value: new Date(acceptTs * 1000).toLocaleString() },
        { label: 'Due back', value: new Date(returnTs * 1000).toLocaleString() },
      ],
      confirmLabel: 'Open offer',
      onSuccess: () => nav(`/loan/${account}/${encodeURIComponent(id)}`),
    });
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  return (
    <>
      <PageHeader
        eyebrow="Owner"
        title="Open a loan offer"
        lead="Commit the inventory by hash, fix a deduction cap per item, and name the one holder who may accept. Everything is checked against the contract's own rules before your wallet opens."
        actions={<Link to="/demo" className="btn-secondary"><Icon name="eye" size={16} /> See it in the demo</Link>}
      />
      <div className="container-page grid grid-cols-1 gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          <Section n={1} title="The loan" hint="Who you lend to and what the validators will see as the loan title and summary.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="loan-id">Loan id</label>
                <input id="loan-id" className="input-mono" value={loanId} onChange={(e) => setLoanId(e.target.value)} data-testid="loan-id" spellCheck={false} />
                {checks.id ? <p className="field-error">{checks.id}</p> : <p className="hint">Unique among your own loans.</p>}
              </div>
              <div>
                <label className="label" htmlFor="holder">Holder address</label>
                <input id="holder" className="input-mono" placeholder="0x…" value={holder} onChange={(e) => setHolder(e.target.value)} data-testid="holder" spellCheck={false} />
                {holder && checks.holder ? <p className="field-error">{checks.holder}</p> : <p className="hint">Only this account can accept.</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="title">Title <span className="font-normal text-muted">({clean(title).length}/120)</span></label>
                <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="title" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="summary">Summary <span className="font-normal text-muted">({clean(summary).length}/600)</span></label>
                <textarea id="summary" className="input min-h-[80px]" value={summary} onChange={(e) => setSummary(e.target.value)} />
              </div>
            </div>
          </Section>

          <Section n={2} title="Items and caps" hint="Each item gets a recorded condition and the fixed amount the owner receives if that item is deducted. Between 1 and 8 items.">
            <div className="space-y-3">
              {rows.map((r, i) => (
                <div key={i} className="rounded-xl border border-line bg-paper-2/40 p-3.5" data-testid={`row-${i + 1}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-display text-lg font-semibold">I{i + 1}</span>
                    {rows.length > 1 && <button type="button" onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))} className="rounded p-1 text-muted hover:text-bad" aria-label={`Remove item ${i + 1}`}><Icon name="close" size={16} /></button>}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                    <input className="input" placeholder="Item name" value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} aria-label={`Item ${i + 1} name`} />
                    <div className="relative">
                      <input className="input-mono pr-12" placeholder="0.0003" inputMode="decimal" value={r.cap} onChange={(e) => setRow(i, { cap: e.target.value })} aria-label={`Item ${i + 1} cap in GEN`} />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">GEN</span>
                    </div>
                    <textarea className="input min-h-[64px] sm:col-span-2" placeholder="Condition at handover (what 'undamaged' means for this item)" value={r.condition} onChange={(e) => setRow(i, { condition: e.target.value })} aria-label={`Item ${i + 1} condition`} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="secondary" small disabled={rows.length >= 8} onClick={() => setRows((rs) => [...rs, { name: '', condition: '', cap: '0.0001' }])}><Icon name="plus" size={14} /> Add item</Button>
              <span className="text-sm text-muted">Caps total <strong className="font-mono text-ink">{capsOk ? formatGen(capsTotal) : '—'} GEN</strong></span>
            </div>
            {(checks.items || checks.caps) && <p className="field-error">{checks.items ?? checks.caps}</p>}
          </Section>

          <Section n={3} title="Inventory document" hint="Validators read this exact file. Download it, host it at a public HTTPS URL that never changes, and paste the URL below.">
            <label className="label" htmlFor="preamble">Opening note <span className="font-normal text-muted">(optional)</span></label>
            <input id="preamble" className="input" placeholder="Recorded by the owner and acknowledged by the holder at handover…" value={preamble} onChange={(e) => setPreamble(e.target.value)} />
            <div className="mt-4 flex items-center justify-between">
              <p className="label !mb-0">Document {manual ? '(edited by hand)' : '(generated)'}</p>
              <button type="button" className="text-xs font-semibold text-cobalt hover:underline" onClick={() => setManual((m) => !m)}>{manual ? 'Back to generated' : 'Edit text by hand'}</button>
            </div>
            {manual ? (
              <textarea className="input-mono mt-2 min-h-[220px]" value={manualText} onChange={(e) => setManualText(e.target.value)} spellCheck={false} aria-label="Inventory text" />
            ) : (
              <pre className="mt-2 max-h-72 overflow-auto rounded-xl border border-line bg-[#14141F] p-4 text-[12.5px] leading-6 text-[#E8E6F2]" data-testid="doc-preview">{generated}</pre>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button variant="secondary" small onClick={download}><Icon name="download" size={14} /> Download inventory.md</Button>
              <span className="text-xs text-muted">{docBytes.toLocaleString()} bytes · UTF-8 · LF line endings</span>
            </div>
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">SHA-256 of the exact bytes</p>
              <div className="mt-1" data-testid="inventory-hash">{hash ? <HashChip hash={hash} full /> : <HashSpinner />}</div>
            </div>
            {checks.doc && <p className="field-error">{checks.doc}</p>}

            <label className="label mt-5" htmlFor="inv-url">Public HTTPS URL where the file is hosted</label>
            <input id="inv-url" className="input-mono" placeholder="https://raw.githubusercontent.com/you/repo/<commit-sha>/inventory.md" value={url} onChange={(e) => { setUrl(e.target.value); setVerdict(null); }} data-testid="inventory-url" spellCheck={false} />
            {url && checks.url ? <p className="field-error">{checks.url}</p> : null}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button variant="ghost" small disabled={!!checks.url || !hash || verifying} onClick={async () => { setVerifying(true); setVerdict(null); setVerdict(await verifyUrlHash(url.trim(), hash)); setVerifying(false); }}><Icon name="shield" size={14} /> Verify URL matches hash</Button>
              {verifying && <HashSpinner label="Fetching" />}
              {verdict?.kind === 'match' && <span className="text-xs font-semibold text-ok">The hosted file hashes to exactly this value.</span>}
              {verdict?.kind === 'mismatch' && <span className="text-xs font-semibold text-bad">The hosted file does NOT match ({verdict.hash.slice(0, 14)}…). Re-upload the downloaded file unchanged.</span>}
              {verdict?.kind === 'unreachable' && <span className="text-xs text-warn">Could not check: {verdict.reason}.</span>}
            </div>
            <Callout tone="tip" title="Host it so it can never change">
              A commit-pinned GitHub raw link or an IPFS gateway URL is ideal. If the host edits the bytes later, the hash stops matching and a validator review will find <em>your</em> evidence tampered: the claim is void and your stake is forfeited. See <Link to="/docs/evidence" className="font-semibold text-cobalt underline">Evidence &amp; hashing</Link>.
            </Callout>
          </Section>

          <Section n={4} title="Money" hint="The deposit the holder locks, and the stake you lock to show good faith.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="deposit">Deposit (GEN)</label>
                <input id="deposit" className="input-mono" inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} data-testid="deposit" />
                {checks.deposit ? <p className="field-error">{checks.deposit}</p> : <p className="hint">At least 0.001 GEN and at least the caps total.</p>}
                {capsOk && capsTotal > 0n && <button type="button" className="mt-1 text-xs font-semibold text-cobalt hover:underline" onClick={() => setDeposit(formatGen(capsTotal < DEFAULT_LIMITS.minDepositWei ? DEFAULT_LIMITS.minDepositWei : capsTotal, 18))}>Use the caps total</button>}
              </div>
              <div>
                <label className="label" htmlFor="stake">Your stake (GEN)</label>
                <input id="stake" className="input-mono" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} data-testid="stake" />
                {checks.stake ? <p className="field-error">{checks.stake}</p> : <p className="hint">At least 0.0001 GEN. Returned unless your evidence cannot be reproduced.</p>}
              </div>
            </div>
            {capsOk && depositWei != null && depositWei > 0n && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-muted"><span>Caps vs deposit</span><span className="font-mono">{formatGen(capsTotal)} / {formatGen(depositWei)} GEN</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper-3/70"><div className={`h-full rounded-full ${capsTotal > depositWei ? 'bg-bad' : 'bg-cobalt'}`} style={{ width: `${Math.min(100, Number((capsTotal * 10000n) / depositWei) / 100)}%` }} /></div>
              </div>
            )}
          </Section>

          <Section n={5} title="Timing" hint="Every window has a 2-minute minimum so you can try the whole flow quickly on Studionet.">
            <div className="mb-4 flex flex-wrap gap-2">
              {(Object.keys(PRESETS) as PresetId[]).map((id) => (
                <button key={id} type="button" onClick={() => applyPreset(id)} className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${preset === id ? 'border-cobalt bg-cobalt text-white' : 'border-line-strong bg-surface text-ink-2 hover:border-cobalt/50'}`}>{PRESETS[id].label}</button>
              ))}
              <span className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${preset === 'custom' ? 'border-cobalt bg-cobalt text-white' : 'border-dashed border-line-strong text-muted'}`}>Custom</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="accept-by">Holder must accept by</label>
                <input id="accept-by" type="datetime-local" className="input" value={acceptBy} onChange={(e) => { setAcceptBy(e.target.value); setPreset('custom'); }} data-testid="accept-by" />
                {windowErrors.acceptBy ? <p className="field-error">{windowErrors.acceptBy}</p> : acceptTs != null && acceptTs - now < 600 ? <p className="hint !text-warn">Under 10 minutes: allow time for wallet confirmation and consensus.</p> : null}
              </div>
              <div>
                <label className="label" htmlFor="return-by">Property due back</label>
                <input id="return-by" type="datetime-local" className="input" value={returnBy} onChange={(e) => { setReturnBy(e.target.value); setPreset('custom'); }} data-testid="return-by" />
                {windowErrors.returnBy && <p className="field-error">{windowErrors.returnBy}</p>}
              </div>
              {([['Owner claim window', claimSpan, setClaimSpan, 'claimWindow'], ['Holder response window', respondSpan, setRespondSpan, 'respondWindow']] as const).map(([label, span, set, key]) => (
                <div key={key}>
                  <label className="label" htmlFor={key}>{label}</label>
                  <div className="flex gap-2">
                    <input id={key} className="input-mono" inputMode="numeric" value={span.value} onChange={(e) => { set({ ...span, value: e.target.value }); setPreset('custom'); }} />
                    <select className="input !w-32" value={span.unit} onChange={(e) => { set({ ...span, unit: e.target.value as Unit }); setPreset('custom'); }} aria-label={`${label} unit`}>
                      <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
                    </select>
                  </div>
                  {windowErrors[key] ? <p className="field-error">{windowErrors[key]}</p> : <p className="hint">{fmtDuration(spanSeconds(span) ?? 0)}</p>}
                </div>
              ))}
            </div>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card ruled className="card-pad">
            <h2 className="text-2xl font-semibold">Ready to open?</h2>
            <ul className="mt-4 space-y-2.5" data-testid="checklist">
              <Check ok={!!account}>Wallet connected</Check>
              <Check ok={!!account && wallet.isCorrectNetwork}>On GenLayer Studionet</Check>
              <Check ok={!checks.id && !checks.holder && !checks.title && !checks.summary}>Loan id, holder, title, summary</Check>
              <Check ok={!checks.items && !checks.caps && !checks.deposit}>Items, caps and deposit consistent</Check>
              <Check ok={!checks.doc && !!hash}>Inventory document valid ({plural(rows.length, 'item')} labelled I1..I{rows.length})</Check>
              <Check ok={!checks.url}>Inventory URL accepted</Check>
              <Check ok={Object.keys(windowErrors).length === 0}>Deadlines within the contract&apos;s limits</Check>
              <Check ok={!checks.stake && !hasShortfall && !!account}>Enough ledger credit for the stake</Check>
            </ul>

            {account && hasShortfall && stakeWei != null && (
              <div className="mt-4 rounded-xl border border-warn/30 bg-warn-50 p-3 text-sm">
                <p className="text-ink-2">You hold <strong className="font-mono">{formatGen(have)}</strong> GEN of credit; the stake needs <strong className="font-mono">{formatGen(stakeWei)}</strong>.</p>
                <Button className="mt-2 w-full" small variant="brass" onClick={() => tx.run({ title: 'Deposit credit for the stake', method: 'deposit_credit', value: stakeWei - have, summary: 'Tops up your ledger credit so you can lock the stake.', rows: [{ label: 'Amount', value: `${formatGen(stakeWei - have)} GEN` }], onSuccess: credit.reload })}>Deposit {formatGen(stakeWei - have)} GEN</Button>
              </div>
            )}
            {!account && <Button className="mt-4 w-full" onClick={wallet.openModal}><Icon name="wallet" size={16} /> Connect wallet</Button>}

            <Button className="mt-4 w-full" disabled={!allOk} onClick={submit} data-testid="submit-offer">Review &amp; open offer</Button>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              You lock {stakeWei != null ? formatGen(stakeWei) : '—'} GEN of credit. The holder locks {depositWei != null ? formatGen(depositWei) : '—'} GEN when accepting. <Badge tone="neutral">Terms are immutable after acceptance</Badge>
            </p>
          </Card>
        </aside>
      </div>
    </>
  );
}
