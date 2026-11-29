const WEI = 10n ** 18n;

/** Parses a decimal GEN amount ("0.0025") into wei. Returns null for anything that is not a plain decimal. */
export function parseGen(input: string): bigint | null {
  const text = input.trim();
  if (!/^\d+(\.\d{1,18})?$/.test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  return BigInt(whole) * WEI + BigInt(frac.padEnd(18, '0'));
}

/** Formats wei as GEN with up to `maxDecimals` decimals, trimming trailing zeros. */
export function formatGen(wei: bigint, maxDecimals = 9): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = abs / WEI;
  const frac = (abs % WEI).toString().padStart(18, '0');
  const cut = frac.slice(0, maxDecimals).replace(/0+$/, '');
  const body = cut ? `${whole.toString()}.${cut}` : whole.toString();
  if (body === '0' && abs > 0n) return `${negative ? '-' : ''}<0.${'0'.repeat(maxDecimals - 1)}1`;
  return (negative ? '-' : '') + body;
}

export function formatWei(wei: bigint): string {
  return wei.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export const isAddress = (v: string) => /^0x[0-9a-fA-F]{40}$/.test(v.trim());
export const isHash32 = (v: string) => /^0x[0-9a-fA-F]{64}$/.test(v.trim());

export function shortAddr(address: string, head = 6, tail = 4): string {
  if (!address || address.length < head + tail + 2) return address ?? '';
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}
export function shortHash(hash: string, head = 10, tail = 8): string {
  if (!hash || hash.length < head + tail + 2) return hash ?? '';
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function sameAddress(a?: string | null, b?: string | null): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

export function fmtDateTime(seconds: number): string {
  if (!seconds) return '—';
  return new Date(seconds * 1000).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 93784 -> "1d 2h 3m". Shows at most the two most significant units. */
export function fmtDuration(totalSeconds: number): string {
  let s = Math.max(0, Math.floor(totalSeconds));
  if (s === 0) return '0s';
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s && !d) parts.push(`${s}s`);
  return parts.slice(0, 2).join(' ');
}

export function fmtRelative(target: number, now: number): string {
  if (!target) return '—';
  const delta = target - now;
  return delta >= 0 ? `in ${fmtDuration(delta)}` : `${fmtDuration(-delta)} ago`;
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Bit n-1 is item In. [1,3] -> 0b101 = 5. */
export function itemsToMask(items: number[]): number {
  let mask = 0;
  for (const item of items) {
    if (item < 1 || item > 8) throw new RangeError('item numbers run from 1 to 8');
    mask |= 1 << (item - 1);
  }
  return mask;
}
export function maskToItems(mask: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 8; i += 1) if ((mask >> i) & 1) out.push(i + 1);
  return out;
}

export function sumCaps(caps: bigint[], mask: number): bigint {
  return maskToItems(mask).reduce((acc, item) => acc + (caps[item - 1] ?? 0n), 0n);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Local date-time input value ("2026-11-28T14:30") from unix seconds. */
export function toLocalInput(seconds: number): string {
  const d = new Date(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fromLocalInput(value: string): number | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}
