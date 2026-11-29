import { AnimatePresence, motion, useInView } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { explorerAddress } from '../lib/config';
import { shortAddr, shortHash } from '../lib/format';
import type { Tone } from '../lib/model';
import { ButtonSpinner } from './Spinners';
import { Icon } from './Icon';

const TONE: Record<Tone, string> = {
  neutral: 'border-line-strong bg-paper-2 text-ink-2',
  cobalt: 'border-cobalt/25 bg-cobalt-50 text-cobalt',
  ok: 'border-ok/25 bg-ok-50 text-ok',
  bad: 'border-bad/25 bg-bad-50 text-bad',
  warn: 'border-warn/30 bg-warn-50 text-warn',
  brass: 'border-brass/30 bg-brass-50 text-brass-600',
};

export function Badge({ tone = 'neutral', children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`badge ${TONE[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Card({ children, className = '', ruled = false }: { children: ReactNode; className?: string; ruled?: boolean }) {
  return <div className={`card ${ruled ? 'card-ruled' : ''} ${className}`}>{children}</div>;
}

export function SectionTitle({ eyebrow, title, lead, align = 'left' }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; align?: 'left' | 'center' }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 className="text-3xl font-semibold leading-tight sm:text-[2.35rem]">{title}</h2>
      {lead && <p className="mt-4 text-[17px] leading-relaxed text-ink-2">{lead}</p>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, lead, actions }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="border-b border-line bg-paper/60">
      <div className="container-page flex flex-col gap-5 py-10 sm:flex-row sm:items-end sm:justify-between sm:py-12">
        <div className="max-w-3xl">
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <h1 className="text-4xl font-semibold leading-[1.1] sm:text-5xl">{title}</h1>
          {lead && <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">{lead}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
    </header>
  );
}

/** Fades content up when it scrolls into view. Opacity never stays at 0 if JS animation is unavailable. */
export function Reveal({ children, delay = 0, className = '', y = 18 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: '0px 0px -8% 0px' });
  // Safety net: if the observer never fires (print view, embedded browsers, background tabs) content still appears.
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), 3000);
    return () => window.clearTimeout(t);
  }, []);
  const inView = seen || late;
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function CopyButton({ value, label = 'Copy', className = '' }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } catch {
        /* nothing else to try */
      }
      area.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }, [value]);
  return (
    <button type="button" onClick={copy} aria-label={`${label}: ${value}`} className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted transition hover:bg-paper-2 hover:text-cobalt ${className}`}>
      <Icon name={done ? 'check' : 'copy'} size={14} className={done ? 'text-ok' : ''} />
      <span>{done ? 'Copied' : label}</span>
    </button>
  );
}

export function AddressChip({ address, you = false, link = true, full = false }: { address: string; you?: boolean; link?: boolean; full?: boolean }) {
  const text = full ? address : shortAddr(address);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper-2/70 py-1 pl-2.5 pr-1 font-mono text-[12.5px] text-ink">
      {link ? (
        <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="hover:text-cobalt" title={address}>
          {text}
        </a>
      ) : (
        <span title={address}>{text}</span>
      )}
      {you && <span className="rounded bg-cobalt px-1 py-px text-[9px] font-bold uppercase tracking-wider text-white">you</span>}
      <CopyButton value={address} label="Copy" className="!px-1" />
    </span>
  );
}

export function HashChip({ hash, full = false }: { hash: string; full?: boolean }) {
  if (!hash) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-line bg-paper-2/70 py-1 pl-2.5 pr-1 font-mono text-[12px] text-ink">
      <span className={full ? 'break-all' : 'truncate'} title={hash}>
        {full ? hash : shortHash(hash)}
      </span>
      <CopyButton value={hash} label="Copy" className="!px-1" />
    </span>
  );
}

export function Stat({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: Parameters<typeof Icon>[0]['name'] }) {
  return (
    <div className="card card-pad !p-5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
        {icon && <Icon name={icon} size={16} className="text-brass" />}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

type CalloutTone = 'note' | 'warn' | 'danger' | 'tip' | 'ok';
const CALLOUT: Record<CalloutTone, { box: string; icon: Parameters<typeof Icon>[0]['name']; tint: string }> = {
  note: { box: 'border-cobalt/20 bg-cobalt-50/70', icon: 'info', tint: 'text-cobalt' },
  tip: { box: 'border-brass/30 bg-brass-50', icon: 'spark', tint: 'text-brass-600' },
  warn: { box: 'border-warn/30 bg-warn-50', icon: 'warn', tint: 'text-warn' },
  danger: { box: 'border-bad/30 bg-bad-50', icon: 'warn', tint: 'text-bad' },
  ok: { box: 'border-ok/25 bg-ok-50', icon: 'check', tint: 'text-ok' },
};

export function Callout({ tone = 'note', title, children, className = '' }: { tone?: CalloutTone; title?: string; children: ReactNode; className?: string }) {
  const c = CALLOUT[tone];
  return (
    <div className={`my-5 flex gap-3 rounded-xl border p-4 ${c.box} ${className}`} role={tone === 'danger' || tone === 'warn' ? 'alert' : 'note'}>
      <Icon name={c.icon} size={18} className={`mt-0.5 shrink-0 ${c.tint}`} />
      <div className="min-w-0 text-sm leading-relaxed text-ink-2">
        {title && <p className="mb-0.5 font-semibold text-ink">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  loading = false,
  className = '',
  small = false,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'brass'; loading?: boolean; small?: boolean }) {
  const cls = { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger', brass: 'btn-brass' }[variant];
  return (
    <button type="button" {...rest} disabled={rest.disabled || loading} className={`${cls} ${small ? 'btn-sm' : ''} ${className}`}>
      {loading && <ButtonSpinner tone={variant === 'primary' || variant === 'brass' ? 'light' : 'dark'} />}
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  children,
  variant = 'primary',
  className = '',
}: {
  to: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost';
  className?: string;
}) {
  const cls = { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost' }[variant];
  return (
    <Link to={to} className={`${cls} ${className}`}>
      {children}
    </Link>
  );
}

export function ExternalLink({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={`inline-flex items-center gap-1 ${className}`}>
      {children}
      <Icon name="external" size={13} className="opacity-70" />
    </a>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  footer,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  dismissible?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onClose();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea, button')?.focus(), 60);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      clearTimeout(t);
      previous?.focus?.();
    };
  }, [open, onClose, dismissible]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && dismissible) onClose();
          }}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className={`card card-ruled flex max-h-[92vh] w-full flex-col overflow-hidden !rounded-b-none sm:!rounded-b-2xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
            initial={{ y: 28, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
              <h2 className="font-display text-2xl font-semibold">{title}</h2>
              {dismissible && (
                <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 rounded-lg p-2 text-muted hover:bg-paper-2 hover:text-ink">
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="border-t border-line bg-paper-2/60 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card card-ruled grid place-items-center px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full border border-brass/30 bg-brass-50 text-brass-600">
        <Icon name="box" size={24} />
      </div>
      <h3 className="mt-4 text-2xl font-semibold">{title}</h3>
      {children && <div className="mt-2 max-w-md text-sm leading-relaxed text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorNote({ title, children, onRetry }: { title: string; children?: ReactNode; onRetry?: () => void }) {
  return (
    <Callout tone="danger" title={title}>
      {children}
      {onRetry && (
        <div className="mt-3">
          <Button variant="secondary" small onClick={onRetry}>
            <Icon name="refresh" size={14} /> Try again
          </Button>
        </div>
      )}
    </Callout>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skeleton block ${className}`} aria-hidden="true" />;
}

/** Ticks once per second so countdowns stay live. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
