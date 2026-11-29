import type { ReactNode } from 'react';
import { CopyButton } from '../components/ui';

/** Responsive table for docs. `head` are column titles, `rows` are arrays of cells. */
export function DocTable({ head, rows, className = '' }: { head: string[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={`not-prose my-6 overflow-x-auto rounded-xl border border-line bg-surface ${className}`}>
      <table className="w-full min-w-[520px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line bg-paper-2/80">
            {head.map((h) => (
              <th key={h} className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line/70 align-top last:border-0">
              {row.map((cell, j) => (
                <td key={j} className={`px-4 py-3 leading-relaxed text-ink-2 ${j === 0 ? 'font-medium text-ink' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Monospace block with a copy button. */
export function CodeBlock({ code, title, lang }: { code: string; title?: string; lang?: string }) {
  return (
    <div className="not-prose my-5 overflow-hidden rounded-xl border border-line-strong bg-[#14141F]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] uppercase tracking-wider text-white/50">
        <span>{title ?? lang ?? 'text'}</span>
        <CopyButton value={code} label="Copy" className="!text-white/60 hover:!bg-white/10 hover:!text-white" />
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-6 text-[#E8E6F2]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md border border-line-strong bg-surface px-1.5 py-0.5 text-[12px] font-medium text-ink shadow-[0_1px_0_rgb(var(--line-strong))]">{children}</kbd>;
}

const KIND: Record<string, string> = {
  view: 'border-cobalt/25 bg-cobalt-50 text-cobalt',
  write: 'border-brass/30 bg-brass-50 text-brass-600',
  payable: 'border-ok/25 bg-ok-50 text-ok',
};
export function KindTag({ kind }: { kind: 'view' | 'write' | 'payable' }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${KIND[kind]}`}>{kind}</span>;
}

/** Numbered step list with large cobalt numerals. */
export function StepList({ steps }: { steps: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="not-prose my-6 space-y-4">
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cobalt/25 bg-cobalt-50 font-display text-base font-semibold text-cobalt">{i + 1}</span>
          <div className="min-w-0 pt-0.5">
            <p className="font-semibold text-ink">{s.title}</p>
            <div className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{s.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
