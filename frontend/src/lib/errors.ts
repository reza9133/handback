/** Turns wallet, RPC and contract failures into something a person can act on. */

export type ErrorKind = 'rejected' | 'revert' | 'rate-limit' | 'network' | 'wallet' | 'unknown';

export interface Explained {
  kind: ErrorKind;
  title: string;
  detail: string;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as { cause?: unknown }).cause;
    const short = (error as { shortMessage?: string }).shortMessage;
    return [short ?? error.message, cause instanceof Error ? cause.message : ''].filter(Boolean).join(' | ');
  }
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
  } catch {
    return String(error);
  }
}

/** Pulls "Claim window is over" out of "[EXPECTED] Claim window is over". */
export function extractContractMessage(text: string): string | null {
  const match = /\[EXPECTED\]\s*([^"\\\n|]+?)(?=\s*(?:\\n|["\\|\n]|$))/.exec(text);
  return match ? match[1].trim() : null;
}

export function looksLikeRevert(error: unknown): boolean {
  const text = messageOf(error);
  return /\[EXPECTED\]|FINISHED_WITH_ERROR|UserError|VMError|execution reverted by contract/i.test(text);
}

export function describeError(error: unknown): Explained {
  const text = messageOf(error);
  const code = (error as { code?: number | string })?.code;
  if (code === 4001 || code === 'ACTION_REJECTED' || /user (rejected|denied)|rejected the request|request rejected/i.test(text)) {
    return { kind: 'rejected', title: 'Request cancelled', detail: 'You declined the request in your wallet. Nothing was sent.' };
  }
  const contract = extractContractMessage(text);
  if (contract) {
    return { kind: 'revert', title: 'The contract refused this call', detail: contract };
  }
  if (looksLikeRevert(error)) {
    return { kind: 'revert', title: 'The contract refused this call', detail: 'The transaction would fail on the contract. Check the loan\'s state and your inputs.' };
  }
  if (/429|too many requests|rate.?limit/i.test(text)) {
    return { kind: 'rate-limit', title: 'Studionet is rate-limiting requests', detail: 'The public endpoint allows about 60 requests a minute. Wait a few seconds and try again.' };
  }
  if (code === -32002) {
    return { kind: 'wallet', title: 'Wallet is busy', detail: 'A request is already open in your wallet. Open the wallet and finish or reject it.' };
  }
  if (/failed to fetch|networkerror|load failed|timeout|timed out|ECONN|502|503|504/i.test(text)) {
    return { kind: 'network', title: 'Cannot reach Studionet', detail: 'The network request failed. Check your connection and try again in a moment.' };
  }
  return { kind: 'unknown', title: 'Something went wrong', detail: text.length > 400 ? text.slice(0, 400) + '…' : text || 'Unknown error' };
}

/** Walks an arbitrary object (receipt, RPC error) looking for the first string that matches. */
export function deepFindString(node: unknown, test: (s: string) => boolean, depth = 0): string | null {
  if (depth > 8 || node == null) return null;
  if (typeof node === 'string') return test(node) ? node : null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = deepFindString(item, test, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (node instanceof Map) {
    for (const item of node.values()) {
      const hit = deepFindString(item, test, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof node === 'object') {
    for (const item of Object.values(node as Record<string, unknown>)) {
      const hit = deepFindString(item, test, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}
