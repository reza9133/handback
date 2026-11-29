/** Client-side mirrors of the contract's input validation, so mistakes are caught before a wallet prompt. */
import { isAddress, isHash32 } from './format';
import { DEFAULT_LIMITS } from './model';

/** Port of contracts/handback.py::_host. Returns an error message or null when the URL would be accepted. */
export function validateHttpsUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return 'Enter a URL.';
  if (text.length > 512) return 'The URL is longer than 512 characters.';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f]/.test(text)) return 'The URL contains spaces or control characters.';
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return 'This is not a valid URL.';
  }
  if (parsed.protocol !== 'https:') return 'Only https:// URLs are accepted.';
  if (parsed.username || parsed.password) return 'URLs with credentials are not accepted.';
  if (parsed.port && parsed.port !== '443') return 'Only the default HTTPS port is accepted.';
  if (text.includes('#')) return 'URLs with a #fragment are not accepted.';
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host) return 'The URL has no host.';
  if (host === 'localhost' || /\.(localhost|local|internal|test)$/.test(host)) return 'Local and internal hosts are not accepted.';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[') || host.includes(':')) return 'IP-literal hosts are not accepted.';
  const labels = host.split('.');
  if (host.length > 253 || labels.length < 2 || !/^[a-z]{2,63}$/.test(labels[labels.length - 1])) return 'The host name is not a valid public domain.';
  if (labels.some((l) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return 'The host name is not a valid public domain.';
  return null;
}

export function validateLoanId(id: string): string | null {
  const v = id.trim();
  if (!v) return 'Enter a loan id.';
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(v)) return 'Use 1–64 characters: letters, digits, dot, dash or underscore, starting with a letter or digit.';
  return null;
}

export function validateAddress(value: string, label = 'address'): string | null {
  const v = value.trim();
  if (!v) return `Enter the ${label}.`;
  if (!isAddress(v)) return `The ${label} must be a 0x… address with 40 hex characters.`;
  if (/^0x0{40}$/i.test(v)) return `The ${label} cannot be the zero address.`;
  return null;
}

export function validateHash(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Enter the SHA-256 hash.';
  if (!isHash32(v)) return 'A hash is 0x followed by 64 hex characters.';
  if (v !== v.toLowerCase()) return 'The contract wants lowercase hex.';
  return null;
}

export interface TimeInputs {
  now: number;
  acceptBy: number | null;
  returnBy: number | null;
  claimWindow: number | null;
  respondWindow: number | null;
}

/** The deadline rules of open_loan, evaluated at `now`. Returns messages keyed by field. */
export function validateWindows(t: TimeInputs): Record<string, string> {
  const e: Record<string, string> = {};
  const L = DEFAULT_LIMITS;
  if (t.acceptBy == null) e.acceptBy = 'Pick the acceptance deadline.';
  else if (t.acceptBy < t.now + L.minWindowSeconds + 30) e.acceptBy = 'The acceptance deadline must be at least a few minutes from now (the contract minimum is 2 minutes at execution time).';
  else if (t.acceptBy > t.now + L.maxAcceptHorizon) e.acceptBy = 'The acceptance deadline can be at most 30 days from now.';
  if (t.returnBy == null) e.returnBy = 'Pick the due date.';
  else if (t.acceptBy != null && !e.acceptBy) {
    if (t.returnBy < t.acceptBy + L.minWindowSeconds) e.returnBy = 'The due date must be at least 2 minutes after the acceptance deadline.';
    else if (t.returnBy > t.acceptBy + L.maxLoanTerm) e.returnBy = 'The loan term can be at most 90 days after the acceptance deadline.';
  }
  if (t.claimWindow == null || t.claimWindow < L.minWindowSeconds || t.claimWindow > L.maxClaimWindowSeconds) e.claimWindow = 'The claim window must be between 2 minutes and 14 days.';
  if (t.respondWindow == null || t.respondWindow < L.minWindowSeconds || t.respondWindow > L.maxRespondWindowSeconds) e.respondWindow = 'The response window must be between 2 minutes and 7 days.';
  return e;
}
