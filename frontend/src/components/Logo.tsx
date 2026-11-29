import { useId } from 'react';

interface MarkProps {
  size?: number;
  /** Rotate the eight-item ring slowly (hero use). */
  spin?: boolean;
  /** Hide the outer rings; used at very small sizes. */
  simple?: boolean;
  className?: string;
  title?: string;
}

/**
 * The Handback seal. A notary-style ring of eight segments (one per inventory item, the contract's maximum),
 * a solid GenLayer-cobalt disc, and an H whose crossbar is an arrow travelling back to where it started.
 */
export function LogoMark({ size = 40, spin = false, simple = false, className, title = 'Handback' }: MarkProps) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title} className={className}>
      <defs>
        <linearGradient id={`${id}-disc`} x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3B39FF" />
          <stop offset="1" stopColor="#0A08C9" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="26" y1="30" x2="40" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4D893" />
          <stop offset="1" stopColor="#D9A84A" />
        </linearGradient>
      </defs>
      {!simple && (
        <>
          <circle cx="32" cy="32" r="30.4" fill="#FBF9F4" />
          <circle cx="32" cy="32" r="29.2" fill="none" stroke="#110FFF" strokeWidth="1.4" />
          <g style={spin ? { transformOrigin: '32px 32px', animation: 'hb-spin 28s linear infinite' } : undefined}>
            <circle
              cx="32"
              cy="32"
              r="25.6"
              fill="none"
              stroke="#A67C2E"
              strokeWidth="2.2"
              strokeDasharray="15.2 4.9"
              strokeDashoffset="-2.45"
              transform="rotate(-90 32 32)"
            />
          </g>
        </>
      )}
      <circle cx="32" cy="32" r={simple ? 29 : 21.6} fill={`url(#${id}-disc)`} />
      <rect x="20.3" y="19.8" width="4.9" height="24.4" rx="1.5" fill="#fff" />
      <rect x="38.8" y="19.8" width="4.9" height="24.4" rx="1.5" fill="#fff" />
      <path d="M38.8 32H31" stroke={`url(#${id}-gold)`} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M24.6 32l7.6-5.9v11.8z" fill={`url(#${id}-gold)`} />
    </svg>
  );
}

export function Wordmark({ className = '', tone = 'ink' }: { className?: string; tone?: 'ink' | 'white' }) {
  return (
    <span
      className={`font-display text-[1.35rem] font-semibold leading-none tracking-tight ${tone === 'white' ? 'text-white' : 'text-ink'} ${className}`}
      style={{ fontVariationSettings: "'opsz' 96" }}
    >
      Hand<span className={`italic ${tone === 'white' ? 'text-[#E7C27A]' : 'text-cobalt'}`}>back</span>
    </span>
  );
}

export function BrandLockup({ size = 38, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <LogoMark size={size} />
      <span className="flex flex-col gap-1">
        <Wordmark />
        {tagline && <span className="hidden text-[9.5px] sm:block font-semibold uppercase tracking-[0.2em] text-muted">Itemized deposit escrow</span>}
      </span>
    </span>
  );
}
