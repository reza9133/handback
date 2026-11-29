import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoanCard } from '../components/loan/LoanParts';
import { Icon } from '../components/Icon';
import { LedgerSpinner } from '../components/Spinners';
import { Button, EmptyState, ErrorNote, PageHeader, Skeleton } from '../components/ui';
import { describeError } from '../lib/errors';
import type { Explained } from '../lib/errors';
import { fetchLoan, fetchLoanCount, fetchLoanRef } from '../lib/hooks';
import { sameAddress } from '../lib/format';
import type { Loan } from '../lib/model';
import { validateAddress, validateLoanId } from '../lib/validate';
import { useWallet } from '../lib/wallet/WalletContext';

const PAGE = 6;
type Filter = 'all' | 'mine' | LoanStatusFilter;
type LoanStatusFilter = 'offered' | 'active' | 'claimed' | 'settled';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'offered', label: 'Offered' },
  { id: 'active', label: 'On loan' },
  { id: 'claimed', label: 'Claim open' },
  { id: 'settled', label: 'Settled' },
];

function FindLoan() {
  const nav = useNavigate();
  const [owner, setOwner] = useState('');
  const [id, setId] = useState('');
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="card card-pad grid gap-3 sm:grid-cols-[1.6fr_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = validateAddress(owner, 'owner address') ?? validateLoanId(id);
        setErr(problem);
        if (!problem) nav(`/loan/${owner.trim()}/${encodeURIComponent(id.trim())}`);
      }}
    >
      <div>
        <label className="label" htmlFor="find-owner">Owner address</label>
        <input id="find-owner" className="input-mono" placeholder="0x…" value={owner} onChange={(e) => setOwner(e.target.value)} spellCheck={false} />
      </div>
      <div>
        <label className="label" htmlFor="find-id">Loan id</label>
        <input id="find-id" className="input-mono" placeholder="photo-kit-01" value={id} onChange={(e) => setId(e.target.value)} spellCheck={false} />
      </div>
      <Button type="submit"><Icon name="search" size={16} /> Open loan</Button>
      {err && <p className="field-error sm:col-span-3">{err}</p>}
    </form>
  );
}

export default function Loans() {
  const wallet = useWallet();
  const account = wallet.status === 'connected' ? wallet.account : null;
  const [total, setTotal] = useState<number | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loaded, setLoaded] = useState(0); // how many refs (from newest) we have walked
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Explained | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const generation = useRef(0);

  const loadMore = useCallback(async (count: number, from: number, gen: number, append: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const upto = Math.max(0, count - from - PAGE);
      const indices: number[] = [];
      for (let i = count - 1 - from; i >= upto; i -= 1) indices.push(i);
      const found: Loan[] = [];
      for (const index of indices) {
        const ref = await fetchLoanRef(index);
        const { loan } = await fetchLoan(ref.owner, ref.loanId);
        if (gen !== generation.current) return;
        found.push(loan);
        setLoans((prev) => (append || found.length > 1 ? [...prev.filter((l) => !(sameAddress(l.owner, loan.owner) && l.loanId === loan.loanId)), loan] : [loan]));
      }
      setLoaded(from + indices.length);
    } catch (e) {
      if (gen === generation.current) setError(describeError(e));
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  }, []);

  const start = useCallback(async () => {
    const gen = ++generation.current;
    setLoans([]);
    setLoaded(0);
    setTotal(null);
    setLoading(true);
    setError(null);
    try {
      const count = await fetchLoanCount(true);
      if (gen !== generation.current) return;
      setTotal(count);
      if (count === 0) {
        setLoading(false);
        return;
      }
      await loadMore(count, 0, gen, false);
    } catch (e) {
      if (gen === generation.current) {
        setError(describeError(e));
        setLoading(false);
      }
    }
  }, [loadMore]);

  useEffect(() => {
    void start();
    return () => {
      generation.current += 1;
    };
  }, [start]);

  const visible = loans.filter((l) => {
    if (filter === 'all') return true;
    if (filter === 'mine') return !!account && (sameAddress(l.owner, account) || sameAddress(l.holder, account));
    return l.status === filter;
  });
  const more = total != null && loaded < total;

  return (
    <>
      <PageHeader
        eyebrow="Registry"
        title="Every loan, straight from the contract"
        lead="Read directly from Studionet — no server, no index. Newest loans first."
        actions={<><Button variant="secondary" onClick={() => void start()}><Icon name="refresh" size={16} /> Reload</Button><a href="#/new" className="btn-primary"><Icon name="plus" size={16} /> New offer</a></>}
      />
      <div className="container-page space-y-8 py-10">
        <FindLoan />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter loans">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${filter === f.id ? 'border-cobalt bg-cobalt text-white' : 'border-line-strong bg-surface text-ink-2 hover:border-cobalt/50'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted" data-testid="loan-total">
            {total == null ? 'Counting loans…' : `${total} loan${total === 1 ? '' : 's'} on the contract · ${loans.length} loaded`}
          </p>
        </div>

        {filter === 'mine' && !account && <p className="rounded-xl border border-line bg-paper-2/60 p-4 text-sm text-ink-2">Connect a wallet to see the loans where you are the owner or the holder.</p>}
        {error && <ErrorNote title={error.title} onRetry={() => void start()}>{error.detail}</ErrorNote>}

        {visible.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="loan-grid">
            {visible.map((l) => <LoanCard key={`${l.owner}:${l.loanId}`} loan={l} account={account} />)}
          </div>
        )}

        {loading && (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {Array.from({ length: visible.length ? 1 : 3 }, (_, i) => (
              <div key={i} className="card card-pad space-y-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <div className="flex items-center gap-2 pt-2 text-xs text-muted"><LedgerSpinner /> Reading from Studionet</div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && total === 0 && (
          <EmptyState title="No loans yet" action={<a href="#/new" className="btn-primary">Open the first offer</a>}>
            The contract has no loans. Be the first: commit an inventory, set the caps and name a holder.
          </EmptyState>
        )}
        {!loading && !error && total !== 0 && visible.length === 0 && loans.length > 0 && (
          <p className="rounded-xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">No loaded loan matches this filter yet.{more ? ' Load more to keep looking.' : ''}</p>
        )}

        {more && !loading && (
          <div className="grid place-items-center gap-2">
            <Button variant="secondary" onClick={() => total != null && void loadMore(total, loaded, generation.current, true)}>Load {Math.min(PAGE, (total ?? 0) - loaded)} older loans</Button>
            <p className="max-w-md text-center text-xs text-muted">The contract has no per-account index, so lists are built by reading loans one at a time. The public RPC allows about 60 requests a minute.</p>
          </div>
        )}
      </div>
    </>
  );
}
