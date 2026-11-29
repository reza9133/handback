import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { HashSpinner } from '../components/Spinners';
import { Badge, Button, Callout, Card, CopyButton, PageHeader } from '../components/ui';
import { fmtDateTime, fmtDuration, formatGen, fromLocalInput, itemsToMask, maskToItems, nowSeconds, parseGen, plural, sumCaps, toLocalInput } from '../lib/format';
import { MAX_DOC_BYTES, sha256Hex, utf8, verifyUrlHash } from '../lib/hash';
import type { UrlVerdict } from '../lib/hash';
import { checkInventory } from '../lib/inventory';
import { validateHttpsUrl } from '../lib/validate';

type TabId = 'hash' | 'inventory' | 'mask' | 'units' | 'time' | 'url';
const TABS: { id: TabId; label: string; icon: Parameters<typeof Icon>[0]['name'] }[] = [
  { id: 'hash', label: 'Hash a document', icon: 'hash' },
  { id: 'inventory', label: 'Inventory checker', icon: 'doc' },
  { id: 'mask', label: 'Item mask', icon: 'list' },
  { id: 'units', label: 'GEN ↔ wei & caps', icon: 'coin' },
  { id: 'time', label: 'Time helper', icon: 'clock' },
  { id: 'url', label: 'URL checker', icon: 'link' },
];

function Output({ label, value, mono = true }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-paper-2/50 px-3.5 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className={`mt-0.5 break-all text-sm ${mono ? 'font-mono' : ''}`}>{value}</div>
    </div>
  );
}

function Fact({ ok, children }: { ok: boolean | null; children: ReactNode }) {
  const tone = ok === null ? 'text-muted' : ok ? 'text-ok' : 'text-bad';
  return (
    <li className={`flex items-start gap-2 text-sm ${tone}`}>
      <span className="mt-0.5 shrink-0">{ok === null ? '·' : ok ? <Icon name="check" size={15} /> : <Icon name="close" size={15} />}</span>
      <span className={ok === null ? '' : 'text-ink-2'}>{children}</span>
    </li>
  );
}

// ---------------------------------------------------------------- hash
function HashTool() {
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [hash, setHash] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const bytes = useMemo(() => (file ? file.bytes : utf8(text)), [file, text]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    void sha256Hex(bytes).then((h) => {
      if (live) {
        setHash(h);
        setBusy(false);
      }
    });
    return () => {
      live = false;
    };
  }, [bytes]);

  const asText = useMemo(() => {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return null;
    }
  }, [bytes]);
  const crlf = asText != null && /\r\n/.test(asText);
  const lone = asText != null && /\r(?!\n)/.test(asText);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Computes the exact value the contract expects: <code>0x</code> + 64 lowercase hex characters of the SHA-256 over the raw bytes. Nothing leaves your browser.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="hash-text">Paste text</label>
          <textarea id="hash-text" className="input-mono min-h-[180px]" value={file ? '' : text} disabled={!!file} onChange={(e) => setText(e.target.value)} placeholder="I1: Camera body - ..." spellCheck={false} data-testid="hash-text" />
        </div>
        <div>
          <p className="label">…or choose a file</p>
          <input ref={input} type="file" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }); }} />
          <button type="button" onClick={() => input.current?.click()} className="flex h-[180px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-paper-2/40 text-sm text-muted transition hover:border-cobalt/50 hover:text-ink">
            <Icon name="upload" size={22} />
            {file ? <span className="font-medium text-ink">{file.name}</span> : <span>Click to choose a file</span>}
            <span className="text-xs">Hashed locally, byte for byte</span>
          </button>
          {file && <button type="button" className="mt-2 text-xs font-semibold text-cobalt hover:underline" onClick={() => { setFile(null); if (input.current) input.current.value = ''; }}>Clear file</button>}
        </div>
      </div>
      <div className="rounded-xl border border-line-strong bg-surface p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">SHA-256</p>
        <div className="mt-1 flex flex-wrap items-center gap-3" data-testid="hash-output">
          {busy && !hash ? <HashSpinner /> : <code className="break-all font-mono text-[13px] text-ink">{hash}</code>}
          {hash && <CopyButton value={hash} />}
        </div>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        <Fact ok={bytes.length > 0}>Not empty ({bytes.length.toLocaleString()} bytes)</Fact>
        <Fact ok={bytes.length <= MAX_DOC_BYTES}>At most 30,000 bytes</Fact>
        <Fact ok={asText != null}>Valid UTF-8 (the contract decodes strictly)</Fact>
        <Fact ok={asText == null ? null : !asText.includes('\u0000')}>No NUL characters</Fact>
        <Fact ok={asText == null ? null : !crlf && !lone}>{crlf || lone ? 'Contains Windows (CR) line endings: whatever you host must keep exactly these bytes' : 'LF line endings only'}</Fact>
      </ul>
      <Callout tone="tip" title="The hash is of bytes, not of what you see">
        A trailing newline, a different line ending or a smart-quote swap changes the hash. Hash the file you will host, host that same file unchanged and, if in doubt, compare with <code>sha256sum file.md</code>.
      </Callout>
    </div>
  );
}

// ---------------------------------------------------------------- inventory
const SAMPLE_INV = `# Handover inventory - Photo kit

I1: Camera body - no dents, rear screen unscratched.
I2: 24-70mm lens - glass clean, zoom ring smooth.
I3: Tripod - one small paint chip on the left leg (pre-existing).
`;
function InventoryTool() {
  const [text, setText] = useState(SAMPLE_INV);
  const [count, setCount] = useState(3);
  const problems = useMemo(() => checkInventory(text, count), [text, count]);
  const bytes = utf8(text).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">The same check the contract's tooling runs: every item <code>I1</code>…<code>In</code> must open exactly one line, and nothing outside the declared range may.</p>
      <div className="grid gap-4 md:grid-cols-[1fr_200px]">
        <textarea className="input-mono min-h-[220px]" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Inventory text" data-testid="inv-text" />
        <div>
          <label className="label" htmlFor="inv-count">Item count (item_count)</label>
          <input id="inv-count" type="number" min={1} max={8} className="input-mono" value={count} onChange={(e) => setCount(Math.max(1, Math.min(8, Number(e.target.value) || 1)))} />
          <p className="hint">{bytes.toLocaleString()} bytes of 30,000</p>
        </div>
      </div>
      {problems.length === 0 && bytes <= MAX_DOC_BYTES ? (
        <Callout tone="ok" title="Looks valid">Every item I1..I{count} opens exactly one line.</Callout>
      ) : (
        <Callout tone="danger" title="Problems found">
          <ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}{bytes > MAX_DOC_BYTES && <li>The document is over 30,000 bytes.</li>}</ul>
        </Callout>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- mask
function MaskTool() {
  const [picked, setPicked] = useState<number[]>([2, 5]);
  const [maskInput, setMaskInput] = useState('');
  const [caps, setCaps] = useState('0.0004, 0.0003, 0.00025, 0.0002, 0.00015');
  const mask = itemsToMask(picked);
  const capWei = caps.split(',').map((c) => parseGen(c.trim()));
  const capsOk = capWei.length > 0 && capWei.every((c) => c != null);
  const sum = capsOk ? sumCaps(capWei as bigint[], mask) : null;
  const typed = Number(maskInput);
  const typedOk = maskInput !== '' && Number.isInteger(typed) && typed >= 1 && typed <= 255;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">A claim or an acceptance names items with a bitmask: item <code>In</code> is bit <code>n-1</code>. Pick items to get the number to pass, or paste a mask to read it.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Items">
        {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => {
          const on = picked.includes(n);
          return (
            <button key={n} type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== n) : [...p, n].sort((a, b) => a - b)))} className={`h-11 w-14 rounded-lg border font-display text-lg font-semibold transition ${on ? 'border-cobalt bg-cobalt text-white shadow-sm' : 'border-line-strong bg-surface text-ink-2 hover:border-cobalt/50'}`}>I{n}</button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Output label="Mask (decimal)" value={<span data-testid="mask-dec">{mask}</span>} />
        <Output label="Mask (binary, I8 … I1)" value={mask.toString(2).padStart(8, '0')} />
        <Output label="Items" value={picked.length ? picked.map((n) => `I${n}`).join(', ') : 'none'} />
      </div>
      <div>
        <label className="label" htmlFor="caps-for-mask">Caps for these items (GEN, comma separated)</label>
        <input id="caps-for-mask" className="input-mono" value={caps} onChange={(e) => setCaps(e.target.value)} />
        <p className="hint mt-1">Maximum possible deduction for this mask: <strong className="font-mono text-ink">{sum == null ? '—' : `${formatGen(sum)} GEN`}</strong></p>
      </div>
      <div className="border-t border-line pt-4">
        <label className="label" htmlFor="mask-in">Decode a mask</label>
        <input id="mask-in" className="input-mono max-w-[200px]" inputMode="numeric" placeholder="e.g. 18" value={maskInput} onChange={(e) => setMaskInput(e.target.value)} />
        {maskInput !== '' && (typedOk ? <p className="mt-2 text-sm">Mask <code>{typed}</code> = {maskToItems(typed).map((n) => `I${n}`).join(', ')}</p> : <p className="field-error">A mask is a whole number from 1 to 255.</p>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- units
function UnitsTool() {
  const [gen, setGen] = useState('0.0003');
  const [wei, setWei] = useState('');
  const [caps, setCaps] = useState('0.0004\n0.0003\n0.00025');
  const genWei = parseGen(gen);
  const weiVal = /^\d+$/.test(wei.trim()) ? BigInt(wei.trim()) : null;
  const capLines = caps.split(/[\n,]/).map((l) => l.trim()).filter(Boolean);
  const capsWei = capLines.map((l) => parseGen(l));
  const ok = capLines.length >= 1 && capLines.length <= 8 && capsWei.every((c) => c != null && c >= 10n ** 13n);
  const csv = ok ? (capsWei as bigint[]).map(String).join(',') : '';
  const total = ok ? (capsWei as bigint[]).reduce((a, b) => a + b, 0n) : 0n;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="u-gen">GEN → wei</label>
          <input id="u-gen" className="input-mono" value={gen} onChange={(e) => setGen(e.target.value)} inputMode="decimal" data-testid="u-gen" />
          <p className="mt-1.5 break-all font-mono text-sm" data-testid="u-wei-out">{genWei == null ? <span className="text-bad">Not a valid amount (up to 18 decimals)</span> : `${genWei.toString()} wei`}</p>
        </div>
        <div>
          <label className="label" htmlFor="u-wei">wei → GEN</label>
          <input id="u-wei" className="input-mono" value={wei} onChange={(e) => setWei(e.target.value)} inputMode="numeric" placeholder="300000000000000" />
          <p className="mt-1.5 font-mono text-sm">{wei === '' ? '' : weiVal == null ? <span className="text-bad">Digits only</span> : `${formatGen(weiVal, 18)} GEN`}</p>
        </div>
      </div>
      <div className="border-t border-line pt-5">
        <label className="label" htmlFor="u-caps">Caps text builder: one cap in GEN per line (item I1 first)</label>
        <textarea id="u-caps" className="input-mono min-h-[110px]" value={caps} onChange={(e) => setCaps(e.target.value)} spellCheck={false} />
        {ok ? (
          <div className="mt-3 space-y-3">
            <Output label="caps_text, as open_loan expects it" value={<span className="flex flex-wrap items-center gap-2"><span data-testid="caps-csv">{csv}</span><CopyButton value={csv} /></span>} />
            <p className="text-sm text-muted">{plural(capLines.length, 'item')} · total <strong className="font-mono text-ink">{formatGen(total)} GEN</strong>. The deposit must be at least this much.</p>
          </div>
        ) : (
          <p className="field-error">Between 1 and 8 amounts, each a decimal GEN value of at least 0.00001 (10^13 wei).</p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- time
function TimeTool() {
  const [stamp, setStamp] = useState(() => toLocalInput(nowSeconds() + 3600));
  const [secs, setSecs] = useState('');
  const [amount, setAmount] = useState('3');
  const [unit, setUnit] = useState<'minutes' | 'hours' | 'days'>('days');
  const ts = fromLocalInput(stamp);
  const asSecs = Number(secs);
  const mult = { minutes: 60, hours: 3600, days: 86400 }[unit];
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">The contract takes plain unix seconds for <code>accept_by</code> and <code>return_by</code>, and a number of seconds for the two windows. Windows are at least 120 seconds.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="t-local">Local date &amp; time → unix seconds</label>
          <input id="t-local" type="datetime-local" className="input" value={stamp} onChange={(e) => setStamp(e.target.value)} />
          {ts != null && <div className="mt-2"><Output label="Unix seconds" value={<span className="flex items-center gap-2" data-testid="unix-out">{ts}<CopyButton value={String(ts)} /></span>} /></div>}
        </div>
        <div>
          <label className="label" htmlFor="t-secs">Unix seconds → date</label>
          <input id="t-secs" className="input-mono" inputMode="numeric" value={secs} onChange={(e) => setSecs(e.target.value)} placeholder={String(nowSeconds())} />
          {secs !== '' && <div className="mt-2"><Output label="Local time" value={Number.isFinite(asSecs) && asSecs > 0 ? fmtDateTime(asSecs) : 'Not a valid timestamp'} mono={false} /></div>}
        </div>
      </div>
      <div className="border-t border-line pt-5">
        <label className="label" htmlFor="t-amt">Duration → seconds</label>
        <div className="flex max-w-sm gap-2">
          <input id="t-amt" className="input-mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select className="input !w-32" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} aria-label="Unit">
            <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
          </select>
        </div>
        {Number(amount) > 0 && <p className="mt-2 text-sm">= <strong className="font-mono">{Math.round(Number(amount) * mult).toLocaleString()}</strong> seconds ({fmtDuration(Math.round(Number(amount) * mult))})</p>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper-2 text-xs uppercase tracking-wider text-muted"><tr><th className="px-3 py-2">Window</th><th className="px-3 py-2">Minimum</th><th className="px-3 py-2">Maximum</th></tr></thead>
          <tbody className="divide-y divide-line">
            {[['Accept (from opening)', '2 min', '30 days'], ['Loan term (accept → due)', '2 min', '90 days'], ['Claim window', '2 min', '14 days'], ['Response window', '2 min', '7 days']].map(([a, b, c]) => <tr key={a}><td className="px-3 py-2">{a}</td><td className="px-3 py-2 font-mono">{b}</td><td className="px-3 py-2 font-mono">{c}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- url
function UrlTool() {
  const [url, setUrl] = useState('');
  const [expected, setExpected] = useState('');
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null);
  const [busy, setBusy] = useState(false);
  const problem = url ? validateHttpsUrl(url) : null;
  const canFetch = url !== '' && !problem && /^0x[0-9a-fA-F]{64}$/.test(expected.trim());
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Validators fetch your document from this URL. The contract accepts only plain public <code>https://</code> hosts, and the validators later treat redirects as unavailable.</p>
      <div>
        <label className="label" htmlFor="chk-url">Document URL</label>
        <input id="chk-url" className="input-mono" value={url} onChange={(e) => { setUrl(e.target.value); setVerdict(null); }} placeholder="https://raw.githubusercontent.com/you/repo/<commit>/inventory.md" spellCheck={false} data-testid="chk-url" />
        {url === '' ? null : problem ? <p className="field-error" data-testid="url-problem">{problem}</p> : <p className="mt-1.5 text-sm font-medium text-ok">The contract would accept this URL.</p>}
      </div>
      <div>
        <label className="label" htmlFor="chk-hash">Expected SHA-256 <span className="font-normal text-muted">(optional: enables the fetch check)</span></label>
        <input id="chk-hash" className="input-mono" value={expected} onChange={(e) => { setExpected(e.target.value); setVerdict(null); }} placeholder="0x…" spellCheck={false} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!canFetch || busy} loading={busy} onClick={async () => { setBusy(true); setVerdict(await verifyUrlHash(url.trim(), expected)); setBusy(false); }}>Fetch &amp; compare</Button>
        {verdict?.kind === 'match' && <Badge tone="ok" dot>Match · {verdict.bytes.toLocaleString()} bytes</Badge>}
        {verdict?.kind === 'mismatch' && <Badge tone="bad" dot>Mismatch · got {verdict.hash.slice(0, 16)}…</Badge>}
        {verdict?.kind === 'unreachable' && <Badge tone="warn" dot>Could not check: {verdict.reason}</Badge>}
      </div>
      <Callout tone="note">Browsers enforce CORS, so some hosts refuse this check even though validators (which are not browsers) can read them. A <code>raw.githubusercontent.com</code> URL pinned to a commit works well.</Callout>
    </div>
  );
}

export default function Tools() {
  const [tab, setTab] = useState<TabId>('hash');
  return (
    <>
      <PageHeader eyebrow="Utilities" title="Owner &amp; holder tools" lead="Small, local helpers for the parts of Handback that are easy to get wrong: byte-exact hashes, item masks, wei amounts and deadlines. Everything here runs in your browser." />
      <div className="container-page py-10">
        <Card ruled className="overflow-hidden">
          <div className="flex gap-1 overflow-x-auto border-b border-line bg-paper-2/50 px-2 pt-2" role="tablist" aria-label="Tools">
            {TABS.map((t) => (
              <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} type="button" onClick={() => setTab(t.id)} className={`-mb-px flex shrink-0 items-center gap-2 rounded-t-lg border border-b-0 px-4 py-2.5 text-sm font-semibold transition ${tab === t.id ? 'border-line bg-surface text-cobalt' : 'border-transparent text-muted hover:text-ink'}`}>
                <Icon name={t.icon} size={16} /> {t.label}
              </button>
            ))}
          </div>
          <div className="card-pad" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'hash' && <HashTool />}
            {tab === 'inventory' && <InventoryTool />}
            {tab === 'mask' && <MaskTool />}
            {tab === 'units' && <UnitsTool />}
            {tab === 'time' && <TimeTool />}
            {tab === 'url' && <UrlTool />}
          </div>
        </Card>
        <p className="mt-6 text-sm text-muted">Want the reasoning behind these values? Read <Link to="/docs/evidence" className="font-semibold text-cobalt underline">Evidence &amp; hashing</Link> and the <Link to="/docs/reference" className="font-semibold text-cobalt underline">contract reference</Link>.</p>
      </div>
    </>
  );
}
