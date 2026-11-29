import { useEffect, useState } from 'react';
import { LogoMark } from './Logo';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Eight ticks light up in turn around the seal: one per inventory item. The default loader. */
export function SealSpinner({ size = 72, label = 'Loading' }: { size?: number; label?: string }) {
  return (
    <span role="status" aria-label={label} className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0">
        {Array.from({ length: 8 }, (_, k) => (
          <g key={k} transform={`rotate(${k * 45} 32 32)`}>
            <rect
              x="30.4"
              y="2.5"
              width="3.2"
              height="9.5"
              rx="1.6"
              fill={k % 2 ? '#A67C2E' : '#110FFF'}
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animation: 'hb-tick 1.6s ease-in-out infinite',
                animationDelay: `${k * 0.2}s`,
              }}
            />
          </g>
        ))}
      </svg>
      <span className="relative" style={{ width: size * 0.5, height: size * 0.5 }}>
        <LogoMark size={size * 0.5} simple />
        <span
          className="absolute inset-0 rounded-full border border-cobalt/40"
          style={{ animation: 'hb-pulse-ring 1.6s ease-out infinite' }}
        />
      </span>
    </span>
  );
}

const HEX = '0123456789abcdef';
const randomHex = (n: number) => Array.from({ length: n }, () => HEX[Math.floor(Math.random() * 16)]).join('');

/** A line of hex that keeps scrambling, for anything that is hashing or fetching committed bytes. */
export function HashSpinner({ length = 24, label = 'Hashing' }: { length?: number; label?: string }) {
  const [text, setText] = useState(() => randomHex(length));
  useEffect(() => {
    if (reduced()) return;
    const id = setInterval(() => setText(randomHex(length)), 70);
    return () => clearInterval(id);
  }, [length]);
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-2 font-mono text-xs text-cobalt">
      <span className="rounded border border-cobalt/20 bg-cobalt-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-cobalt">SHA-256</span>
      <span aria-hidden="true">0x{text}</span>
    </span>
  );
}

/** Three ledger lines being written. Small enough for buttons and table rows. */
export function LedgerSpinner({ size = 28, label = 'Working' }: { size?: number; label?: string }) {
  const bars = [1, 0.7, 0.85];
  return (
    <span role="status" aria-label={label} className="inline-flex flex-col justify-center gap-[3px]" style={{ width: size, height: size * 0.75 }}>
      {bars.map((w, i) => (
        <span
          key={i}
          className="block h-[3px] origin-left rounded-full bg-cobalt"
          style={{ width: `${w * 100}%`, animation: 'hb-ledger 1.3s ease-in-out infinite', animationDelay: `${i * 0.18}s` }}
        />
      ))}
    </span>
  );
}

/** Tiny ring for inline use inside buttons. */
export function ButtonSpinner({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <span
      role="status"
      aria-label="Working"
      className={`inline-block h-4 w-4 rounded-full border-2 ${tone === 'light' ? 'border-white/35 border-t-white' : 'border-cobalt/25 border-t-cobalt'}`}
      style={{ animation: 'hb-spin .7s linear infinite' }}
    />
  );
}

/** Validators circling a document while consensus runs. */
export function OrbitSpinner({ size = 120, dots = 5, label = 'Validators reviewing' }: { size?: number; dots?: number; label?: string }) {
  return (
    <span role="status" aria-label={label} className="relative inline-block" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} className="absolute inset-0">
        <circle cx="60" cy="60" r="46" fill="none" stroke="rgb(var(--line-strong))" strokeWidth="1" strokeDasharray="2 5" />
        <circle cx="60" cy="60" r="30" fill="none" stroke="rgb(var(--line))" strokeWidth="1" />
      </svg>
      <span className="absolute left-1/2 top-1/2 grid h-11 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border border-line-strong bg-surface shadow-card">
        <span className="space-y-[3px]">
          {[10, 14, 8].map((w, i) => (
            <span key={i} className="block h-[2px] rounded-full bg-ink/60" style={{ width: w }} />
          ))}
        </span>
      </span>
      {Array.from({ length: dots }, (_, i) => {
        const orbit = i % 2 === 0 ? 46 : 30;
        const dur = 6 + (i % 3) * 2.2;
        return (
          <span
            key={i}
            className="absolute left-1/2 top-1/2 block"
            style={{ width: 0, height: 0, animation: `${i % 2 ? 'hb-spin-rev' : 'hb-spin'} ${dur}s linear infinite`, animationDelay: `${-i * 1.1}s` }}
          >
            <span
              className={`absolute block rounded-full ${i % 2 ? 'bg-brass' : 'bg-cobalt'}`}
              style={{ width: 9, height: 9, left: orbit - 4.5, top: -4.5, boxShadow: '0 0 0 3px rgb(var(--surface)), 0 0 14px rgb(var(--cobalt) / .35)' }}
            />
          </span>
        );
      })}
    </span>
  );
}

export function PageLoader({ label = 'Loading from Studionet…', hint }: { label?: string; hint?: string }) {
  return (
    <div className="grid place-items-center py-20 text-center">
      <SealSpinner size={84} label={label} />
      <p className="mt-5 font-display text-lg text-ink">{label}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-muted">{hint}</p>}
    </div>
  );
}
