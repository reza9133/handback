import { useRef, useState } from 'react';
import { sha256File, verifyUrlHash } from '../../lib/hash';
import type { UrlVerdict } from '../../lib/hash';
import { validateHash, validateHttpsUrl } from '../../lib/validate';
import { Icon } from '../Icon';
import { HashSpinner } from '../Spinners';
import { Button } from '../ui';

export interface Evidence {
  url: string;
  hash: string;
}

/** null when fine. `optional` allows both fields to be empty (a report that is simply absent). */
export function evidenceError(e: Evidence, optional = false): string | null {
  const noUrl = !e.url.trim();
  const noHash = !e.hash.trim();
  if (optional && noUrl && noHash) return null;
  if (optional && (noUrl || noHash)) return 'A report needs both a URL and a SHA-256 (or leave both empty).';
  return validateHttpsUrl(e.url) ?? validateHash(e.hash);
}

export function EvidenceField({
  label,
  value,
  onChange,
  optional = false,
  hint,
}: {
  label: string;
  value: Evidence;
  onChange: (next: Evidence) => void;
  optional?: boolean;
  hint?: string;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [hashing, setHashing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null);
  const [touched, setTouched] = useState(false);
  const error = evidenceError(value, optional);
  const urlErr = value.url.trim() ? validateHttpsUrl(value.url) : null;
  const hashErr = value.hash.trim() ? validateHash(value.hash) : null;

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setHashing(true);
    try {
      onChange({ ...value, hash: await sha256File(f) });
      setVerdict(null);
    } finally {
      setHashing(false);
    }
  };

  const verify = async () => {
    setVerifying(true);
    setVerdict(null);
    setVerdict(await verifyUrlHash(value.url.trim(), value.hash));
    setVerifying(false);
  };

  return (
    <fieldset className="rounded-xl border border-line bg-paper-2/40 p-4">
      <legend className="px-1 text-[13px] font-semibold text-ink-2">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </legend>
      {hint && <p className="hint mb-3 mt-0">{hint}</p>}
      <label className="label" htmlFor={`${label}-url`}>Public HTTPS URL</label>
      <input
        id={`${label}-url`}
        className="input-mono"
        placeholder="https://raw.githubusercontent.com/you/repo/<commit>/report.md"
        value={value.url}
        onChange={(e) => {
          onChange({ ...value, url: e.target.value });
          setVerdict(null);
        }}
        onBlur={() => setTouched(true)}
        spellCheck={false}
        autoComplete="off"
      />
      {urlErr && <p className="field-error">{urlErr}</p>}
      <label className="label mt-3" htmlFor={`${label}-hash`}>SHA-256 of the exact file bytes</label>
      <div className="flex gap-2">
        <input
          id={`${label}-hash`}
          className="input-mono"
          placeholder="0x… (64 hex characters)"
          value={value.hash}
          onChange={(e) => {
            onChange({ ...value, hash: e.target.value.trim() });
            setVerdict(null);
          }}
          onBlur={() => setTouched(true)}
          spellCheck={false}
          autoComplete="off"
        />
        <input ref={file} type="file" className="sr-only" tabIndex={-1} onChange={(e) => void pick(e.target.files?.[0])} aria-label={`Choose a file to hash for ${label}`} />
        <Button variant="secondary" onClick={() => file.current?.click()} title="Compute the hash from a local file">
          <Icon name="upload" size={15} /> File
        </Button>
      </div>
      {hashErr && <p className="field-error">{hashErr}</p>}
      {touched && error && !urlErr && !hashErr && <p className="field-error">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="ghost" small disabled={!!error || !value.url.trim() || verifying} onClick={() => void verify()}>
          <Icon name="shield" size={14} /> Verify URL matches hash
        </Button>
        {(hashing || verifying) && <HashSpinner label={hashing ? 'Hashing file' : 'Fetching URL'} />}
        {verdict?.kind === 'match' && <span className="text-xs font-semibold text-ok">Match — {verdict.bytes.toLocaleString()} bytes hash to exactly this value.</span>}
        {verdict?.kind === 'mismatch' && <span className="text-xs font-semibold text-bad">Mismatch — the URL serves {verdict.bytes.toLocaleString()} bytes hashing to {verdict.hash.slice(0, 14)}…</span>}
        {verdict?.kind === 'unreachable' && <span className="text-xs text-warn">Could not check: {verdict.reason}.</span>}
      </div>
    </fieldset>
  );
}
