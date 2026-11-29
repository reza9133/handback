import { useCallback, useEffect, useRef, useState } from 'react';
import { readView } from './chain';
import { describeError } from './errors';
import type { Explained } from './errors';
import { parseAccounting, parseClaim, parseInfo, parseLoan } from './model';
import type { Accounting, Claim, Info, Loan } from './model';

export interface AsyncState<T> {
  data: T | null;
  error: Explained | null;
  loading: boolean;
  reload: () => void;
}

/** Runs `loader` on mount and whenever `deps` change. Stale responses are ignored. */
export function useAsync<T>(loader: (() => Promise<T>) | null, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Explained | null>(null);
  const [loading, setLoading] = useState<boolean>(!!loader);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useCallback(loader ?? (async () => null as T), deps);

  useEffect(() => {
    if (!loader) {
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    stable().then(
      (value) => {
        if (mine !== seq.current) return;
        setData(value);
        setLoading(false);
      },
      (e) => {
        if (mine !== seq.current) return;
        setError(describeError(e));
        setLoading(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stable, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, loading, reload };
}

type Raw = Record<string, unknown>;

export interface LoanBundle {
  loan: Loan;
  claim: Claim | null;
}

export async function fetchLoan(owner: string, id: string, force = false): Promise<LoanBundle> {
  const raw = await readView<Raw>('get_loan', [owner, id], { ttlMs: 6000, force });
  const loan = parseLoan(raw);
  const claim = loan.claimed ? parseClaim(await readView<Raw>('get_claim', [owner, id], { ttlMs: 6000, force })) : null;
  return { loan, claim };
}

export async function fetchInfo(): Promise<Info> {
  return parseInfo(await readView<Raw>('get_info', [], { ttlMs: 5 * 60_000 }));
}

export async function fetchAccounting(force = false): Promise<Accounting> {
  return parseAccounting(await readView<Raw>('get_accounting', [], { ttlMs: 10_000, force }));
}

export async function fetchLoanCount(force = false): Promise<number> {
  return Number(await readView<bigint | number>('get_loan_count', [], { ttlMs: 10_000, force }));
}

export async function fetchLoanRef(index: number): Promise<{ owner: string; loanId: string }> {
  const raw = await readView<Raw>('get_loan_ref', [BigInt(index)], { ttlMs: 10 * 60_000 });
  return { owner: String(raw.owner), loanId: String(raw.loan_id) };
}

export async function fetchCredit(address: string, force = false): Promise<bigint> {
  const v = await readView<bigint | number>('get_available_credit', [address], { ttlMs: 8000, force });
  return BigInt(v);
}
