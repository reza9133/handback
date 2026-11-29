/**
 * Everything that talks to Studionet.
 *  - reads: gen_call through genlayer-js, behind a limiter (the public RPC allows ~60 requests/min per IP) and a short cache
 *  - writes: simulate -> estimate fees -> sign with the EIP-6963 provider the user picked -> poll consensus -> report the real outcome
 */
import { chains, createClient } from 'genlayer-js';
import { CONTRACT_ADDRESS, RPC_MIN_GAP_MS, RPC_URL } from './config';
import { deepFindString, extractContractMessage, looksLikeRevert } from './errors';
import { METHOD_BY_NAME } from './methods';
import type { Eip1193Provider } from './wallet/eip6963';

type Address = `0x${string}`;

export const readClient = createClient({ chain: chains.studionet, endpoint: RPC_URL });

// -------------------------------------------------------------------------------- limiter + cache

class Limiter {
  private queue: Array<() => void> = [];
  private active = 0;
  private nextStart = 0;
  constructor(
    private readonly gapMs: number,
    private readonly concurrency: number,
  ) {}

  run<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(() => {
        this.active += 1;
        task()
          .then(resolve, reject)
          .finally(() => {
            this.active -= 1;
            this.pump();
          });
      });
      this.pump();
    });
  }

  private pump(): void {
    if (this.active >= this.concurrency || this.queue.length === 0) return;
    const wait = Math.max(0, this.nextStart - Date.now());
    if (wait > 0) {
      setTimeout(() => this.pump(), wait);
      return;
    }
    this.nextStart = Date.now() + this.gapMs;
    const start = this.queue.shift();
    start?.();
    if (this.queue.length) setTimeout(() => this.pump(), this.gapMs);
  }
}

const limiter = new Limiter(RPC_MIN_GAP_MS, 2);

interface CacheEntry {
  at: number;
  value?: unknown;
  pending?: Promise<unknown>;
}
const cache = new Map<string, CacheEntry>();

export function invalidateReads(prefix = ''): void {
  for (const key of [...cache.keys()]) if (key.startsWith(prefix)) cache.delete(key);
}

/** Converts decoded calldata to plain JS: Map -> object, arrays recursed, bigint kept as bigint. */
export function plain(value: unknown): unknown {
  if (value instanceof Map) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of value.entries()) out[String(k)] = plain(v);
    return out;
  }
  if (Array.isArray(value)) return value.map(plain);
  if (value instanceof Uint8Array) return '0x' + Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
  return value;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type CallArg = string | number | bigint;

export interface ReadOptions {
  ttlMs?: number;
  force?: boolean;
}

export async function readView<T = unknown>(name: string, args: CallArg[] = [], options: ReadOptions = {}): Promise<T> {
  const spec = METHOD_BY_NAME[name];
  if (!spec || spec.kind !== 'view') throw new Error(`${name} is not a view method of Handback`);
  const key = `${name}(${args.map(String).join(',')})`;
  const ttl = options.ttlMs ?? 8000;
  const hit = cache.get(key);
  if (!options.force && hit) {
    if (hit.pending) return hit.pending as Promise<T>;
    if (Date.now() - hit.at < ttl) return hit.value as T;
  }
  const pending = limiter
    .run(async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const raw = await readClient.readContract({
            address: CONTRACT_ADDRESS,
            functionName: name,
            args,
            jsonSafeReturn: false,
          } as never);
          return plain(raw) as T;
        } catch (error) {
          lastError = error;
          if (looksLikeRevert(error)) throw error; // a deterministic contract answer, retrying is pointless
          await sleep(1200 * (attempt + 1));
        }
      }
      throw lastError;
    })
    .then((value) => {
      cache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((error) => {
      cache.delete(key);
      throw error;
    });
  cache.set(key, { at: Date.now(), pending });
  return pending;
}

export async function getNativeBalance(address: string): Promise<bigint> {
  return limiter.run(() => readClient.getBalance({ address: address as Address }));
}

// -------------------------------------------------------------------------------- writes

export type WritePhase =
  | { kind: 'simulating' }
  | { kind: 'signing' }
  | { kind: 'submitted'; hash: string }
  | { kind: 'consensus'; hash: string; status: string }
  | { kind: 'done'; hash: string; status: string };

export interface WriteOutcome {
  hash: string;
  ok: boolean;
  status: string;
  /** Contract error text when the execution reverted. */
  message?: string;
}

export interface WriteRequest {
  provider: Eip1193Provider;
  account: string;
  method: string;
  args?: CallArg[];
  /** Native value in wei (payable methods only). */
  value?: bigint;
  onPhase?: (phase: WritePhase) => void;
  signal?: AbortSignal;
}

const DECIDED = new Set(['ACCEPTED', 'FINALIZED', 'UNDETERMINED', 'CANCELED', 'LEADER_TIMEOUT', 'VALIDATORS_TIMEOUT']);

function statusOf(tx: unknown): string {
  const t = tx as { statusName?: unknown; status?: unknown };
  const name = typeof t?.statusName === 'string' ? t.statusName : typeof t?.status === 'string' ? t.status : '';
  return name.toUpperCase();
}

/** True when the receipt says the contract call itself returned normally. */
function executionOutcome(tx: unknown): { ok: boolean; message?: string } {
  const t = tx as Record<string, unknown>;
  const top = String(t?.txExecutionResultName ?? '').toUpperCase();
  const leader = (t?.consensus_data as { leader_receipt?: Array<Record<string, unknown>> } | undefined)?.leader_receipt?.[0];
  const leaderResult = String(leader?.execution_result ?? '').toUpperCase();
  const failed = top === 'FINISHED_WITH_ERROR' || leaderResult === 'ERROR';
  const succeeded = top === 'FINISHED_WITH_RETURN' || leaderResult === 'SUCCESS';
  if (failed || (!succeeded && statusOf(tx) === 'UNDETERMINED')) {
    const text = deepFindString(tx, (s) => s.includes('[EXPECTED]'));
    return { ok: false, message: (text && extractContractMessage(text)) || undefined };
  }
  return { ok: succeeded || statusOf(tx) === 'ACCEPTED' || statusOf(tx) === 'FINALIZED' };
}

export function createWalletClient(provider: Eip1193Provider, account: string) {
  return createClient({
    chain: chains.studionet,
    endpoint: RPC_URL,
    account: account as Address,
    provider: provider as never,
  });
}

/** Methods whose simulation runs a web fetch and an LLM; a dry run would double a minute-long call, so they skip it. */
const SKIP_SIMULATION = new Set(['review_claim']);

export async function sendWrite(req: WriteRequest): Promise<WriteOutcome> {
  const spec = METHOD_BY_NAME[req.method];
  if (!spec || spec.kind === 'view') throw new Error(`${req.method} is not a write method of Handback`);
  const args = req.args ?? [];
  const value = req.value ?? 0n;
  const client = createWalletClient(req.provider, req.account);

  // 1. Dry run: the contract's own guards tell us before the wallet ever opens.
  req.onPhase?.({ kind: 'simulating' });
  if (!SKIP_SIMULATION.has(req.method)) {
    try {
      await client.simulateWriteContract({ address: CONTRACT_ADDRESS, functionName: req.method, args, value } as never);
    } catch (error) {
      if (looksLikeRevert(error)) throw error;
      // Any other failure (endpoint hiccup, simulation unsupported) must not block a valid call.
    }
  }

  // 2. Fees. Studionet may require explicit fees; the estimate runs its own simulation as well.
  let fees: { distribution: unknown; feeValue: bigint; messageAllocations?: unknown } | undefined;
  try {
    const est = await client.estimateTransactionFeesForWrite({ address: CONTRACT_ADDRESS, functionName: req.method, args, value } as never);
    fees = { distribution: est.distribution, feeValue: est.feeValue, messageAllocations: est.messageAllocations };
  } catch (error) {
    if (looksLikeRevert(error)) throw error;
    try {
      const est = await client.estimateTransactionFees({ executionBudgetPerRound: 500_000_000_000_000n });
      fees = { distribution: est.distribution, feeValue: est.feeValue, messageAllocations: est.messageAllocations };
    } catch {
      fees = undefined; // let the SDK decide (works when the fee policy is disabled)
    }
  }

  // 3. Sign and send with the selected wallet.
  req.onPhase?.({ kind: 'signing' });
  const hash = (await client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: req.method,
    args,
    value,
    ...(fees ? { fees } : {}),
  } as never)) as string;
  req.onPhase?.({ kind: 'submitted', hash });
  invalidateReads();

  // 4. Follow consensus until the transaction is decided.
  const started = Date.now();
  let last = '';
  for (;;) {
    if (req.signal?.aborted) return { hash, ok: false, status: last || 'PENDING', message: 'Stopped watching. The transaction may still complete.' };
    if (Date.now() - started > 20 * 60_000) {
      return { hash, ok: false, status: last || 'PENDING', message: 'Still not decided after 20 minutes. Check the transaction in the explorer.' };
    }
    try {
      const tx = await limiter.run(() => client.getTransaction({ hash: hash as never }));
      const status = statusOf(tx);
      if (status && status !== last) {
        last = status;
        req.onPhase?.({ kind: 'consensus', hash, status });
      }
      if (DECIDED.has(status)) {
        const outcome = executionOutcome(tx);
        req.onPhase?.({ kind: 'done', hash, status });
        invalidateReads();
        return { hash, ok: outcome.ok && status !== 'CANCELED', status, message: outcome.message };
      }
    } catch {
      /* transient lookup failure: keep polling */
    }
    await sleep(3500);
  }
}
