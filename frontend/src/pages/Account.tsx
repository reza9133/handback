import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LoanCard } from '../components/loan/LoanParts';
import { Icon } from '../components/Icon';
import { LedgerSpinner } from '../components/Spinners';
import { useTx } from '../components/tx/TxContext';
import { Badge, Button, Callout, Card, ErrorNote, PageHeader, Stat } from '../components/ui';
import { getNativeBalance } from '../lib/chain';
import { describeError } from '../lib/errors';
import { fetchAccounting, fetchCredit, fetchLoan, fetchLoanCount, fetchLoanRef, useAsync } from '../lib/hooks';
import { formatGen, parseGen, sameAddress } from '../lib/format';
import type { Loan } from '../lib/model';
import { useWallet } from '../lib/wallet/WalletContext';

function AccountingCard() {
  const acc = useAsync(() => fetchAccounting(true), []);
  const a = acc.data;
  return (
    <Card className="card-pad">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Contract books</h2>
        {a && <Badge tone={a.solvent ? 'ok' : 'bad'} dot>{a.solvent ? 'Solvent' : 'Shortfall'}</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">The liability invariant, read live from <code>get_accounting</code>: credits + locked deposits + locked stakes never exceed the balance.</p>
      {acc.loading && !a && <div className="mt-4"><LedgerSpinner /></div>}
      {acc.error && <div className="mt-3"><ErrorNote title={acc.error.title} onRetry={acc.reload}>{acc.error.detail}</ErrorNote></div>}
      {a && (
        <dl className="mt-4 divide-y divide-line text-sm">
          {[
            ['Credits (withdrawable)', a.totalCredits],
            ['Locked deposits', a.totalLockedDeposits],
            ['Locked stakes', a.totalLockedStakes],
            ['Accounted liabilities', a.accountedLiabilities],
            ['Contract balance', a.contractBalance],
            ['Unallocated', a.unallocatedBalance],
          ].map(([k, v]) => (
            <div key={k as string} className="flex justify-between py-2"><dt className="text-muted">{k as string}</dt><dd className="font-mono font-semibold">{formatGen(v as bigint)} GEN</dd></div>
          ))}
        </dl>
      )}
    </Card>
  );
}

function MyLoans({ account }: { account: string }) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(null);

  const scan = async () => {
    setBusy(true);
    setError(null);
    setLoans([]);
    setDone(false);
    try {
      const count = await fetchLoanCount(true);
      const limit = Math.min(count, 12);
      for (let i = 0; i < limit; i += 1) {
        setProgress(`Checking loan ${i + 1} of ${limit}…`);
        const ref = await fetchLoanRef(count - 1 - i);
        const { loan } = await fetchLoan(ref.owner, ref.loanId);
        if (sameAddress(loan.owner, account) || sameAddress(loan.holder, account)) setLoans((prev) => [...prev, loan]);
      }
      setDone(true);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Your loans</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">The contract has no per-account index, so this checks the newest 12 loans for ones where you are the owner or the holder.</p>
        </div>
        <Button variant="secondary" loading={busy} onClick={() => void scan()} data-testid="scan-loans"><Icon name="search" size={16} /> Scan newest loans</Button>
      </div>
      {busy && <p className="mt-3 text-sm text-muted">{progress}</p>}
      {error && <div className="mt-3"><ErrorNote title={error.title}>{error.detail}</ErrorNote></div>}
      {loans.length > 0 && <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{loans.map((l) => <LoanCard key={`${l.owner}:${l.loanId}`} loan={l} account={account} />)}</div>}
      {done && loans.length === 0 && <p className="mt-4 rounded-xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">None of the newest loans involve this account. Open one from the <Link to="/new" className="font-semibold text-cobalt underline">New offer</Link> page, or look one up by owner and id on the <Link to="/loans" className="font-semibold text-cobalt underline">Loans</Link> page.</p>}
    </section>
  );
}

export default function Account() {
  const wallet = useWallet();
  const tx = useTx();
  const account = wallet.status === 'connected' ? wallet.account : null;
  const [amount, setAmount] = useState('0.005');

  const credit = useAsync(account ? () => fetchCredit(account, true) : null, [account]);
  const balance = useAsync(account && wallet.isCorrectNetwork ? () => getNativeBalance(account) : null, [account, wallet.isCorrectNetwork]);

  const refresh = () => {
    credit.reload();
    balance.reload();
  };

  const parsed = parseGen(amount);
  const amountError = amount.trim() === '' ? null : parsed == null ? 'Enter a plain decimal number such as 0.005.' : parsed === 0n ? 'The amount must be greater than zero.' : null;
  const available = credit.data ?? 0n;

  if (!account) {
    return (
      <>
        <PageHeader eyebrow="Ledger" title="Your credit and withdrawals" lead="Stakes and deposits are paid from ledger credit, and every payout lands there as a credit you withdraw yourself." />
        <div className="container-page py-12">
          <div className="card card-ruled mx-auto grid max-w-xl place-items-center gap-4 p-10 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full border border-brass/30 bg-brass-50 text-brass-600"><Icon name="wallet" size={28} /></div>
            <h2 className="text-3xl font-semibold">Connect a wallet</h2>
            <p className="text-sm text-muted">The Account page shows your wallet balance and the credit the contract holds for you, and lets you deposit and withdraw.</p>
            <Button onClick={wallet.openModal}><Icon name="wallet" size={16} /> Connect wallet</Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Ledger" title="Your credit and withdrawals" lead="Credit is GEN the contract holds for you. Stakes and deposits are spent from it, every payout lands in it, and only you can withdraw it." />
      <div className="container-page space-y-10 py-10">
        {!wallet.isCorrectNetwork && <Callout tone="warn" title="Wrong network">Switch your wallet to GenLayer Studionet to see balances and send transactions. Use the banner at the top of the page.</Callout>}

        <div className="grid gap-5 md:grid-cols-3">
          <Stat label="Wallet balance" icon="wallet" value={balance.loading && balance.data == null ? '…' : balance.data != null ? `${formatGen(balance.data, 5)}` : '—'} sub="GEN in your wallet on Studionet" />
          <Stat label="Ledger credit" icon="coin" value={credit.loading && credit.data == null ? '…' : `${formatGen(available, 6)}`} sub="GEN held for you by Handback" />
          <Stat label="Next step" icon="spark" value={<span className="text-2xl">{available > 0n ? 'Withdraw or lock' : 'Deposit credit'}</span>} sub={available > 0n ? 'Use credit for a stake or deposit, or withdraw it' : 'You need credit before opening or accepting a loan'} />
        </div>
        {credit.error && <ErrorNote title={credit.error.title} onRetry={credit.reload}>{credit.error.detail}</ErrorNote>}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card ruled className="card-pad">
            <h2 className="text-2xl font-semibold">Deposit credit</h2>
            <p className="mt-1 text-sm text-muted">Sends GEN with <code>deposit_credit</code>. It becomes credit that belongs only to you.</p>
            <label className="label mt-5" htmlFor="amount">Amount (GEN)</label>
            <div className="flex gap-2">
              <input id="amount" className="input-mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="deposit-amount" />
              <Button
                disabled={!parsed || !!amountError}
                onClick={() => parsed && tx.run({ title: 'Deposit credit', method: 'deposit_credit', value: parsed, summary: 'You send GEN to the contract. It is recorded as credit for your address only.', rows: [{ label: 'Amount', value: `${formatGen(parsed)} GEN` }, { label: 'Credit after', value: `${formatGen(available + parsed)} GEN` }], onSuccess: refresh })}
                data-testid="deposit-submit"
              >
                Deposit
              </Button>
            </div>
            {amountError && <p className="field-error">{amountError}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {['0.001', '0.002', '0.005', '0.01'].map((v) => (
                <button key={v} type="button" onClick={() => setAmount(v)} className="rounded-full border border-line-strong bg-surface px-3 py-1 font-mono text-xs hover:border-cobalt/50">{v}</button>
              ))}
            </div>
            <p className="hint">A stake needs at least 0.0001 GEN and a deposit at least 0.001 GEN. Your wallet also pays the network fee.</p>
          </Card>

          <Card ruled className="card-pad">
            <h2 className="text-2xl font-semibold">Withdraw credit</h2>
            <p className="mt-1 text-sm text-muted">Withdrawing zeroes your whole available credit, then sends it back to your wallet in one transfer.</p>
            <div className="mt-5 rounded-xl border border-line bg-paper-2/60 p-4">
              <p className="text-xs uppercase tracking-wider text-muted">Available to withdraw</p>
              <p className="mt-1 font-display text-3xl font-semibold">{formatGen(available, 9)} <span className="text-lg text-muted">GEN</span></p>
            </div>
            <Button
              className="mt-4 w-full"
              disabled={available === 0n}
              onClick={() => tx.run({ title: 'Withdraw credit', method: 'withdraw_credit', summary: 'The contract zeroes your credit and emits one native transfer to your address.', rows: [{ label: 'Amount', value: `${formatGen(available)} GEN` }, { label: 'To', value: <span className="font-mono text-xs">{account}</span> }], onSuccess: refresh })}
              data-testid="withdraw-submit"
            >
              Withdraw all credit
            </Button>
            <p className="hint">Locked deposits and stakes are not credit; they are released when their loan settles.</p>
          </Card>
        </div>

        <MyLoans account={account} />

        <div className="grid gap-6 lg:grid-cols-2">
          <AccountingCard />
          <Card className="card-pad">
            <h2 className="text-2xl font-semibold">How the ledger works</h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink-2">
              <li><strong>Credit</strong> is yours alone. Nobody else can spend or withdraw it.</li>
              <li><strong>Stake</strong> is locked from the owner&apos;s credit when an offer opens, and comes back unless the owner&apos;s committed evidence cannot be reproduced.</li>
              <li><strong>Deposit</strong> is locked from the holder&apos;s credit on acceptance and returned minus the fixed caps of deducted items.</li>
              <li><strong>Settlement</strong> never sends GEN. It credits the ledger; you withdraw when you like.</li>
            </ul>
            <p className="mt-4 text-sm"><Link to="/docs/money" className="font-semibold text-cobalt underline">Read the full money-flow guide</Link></p>
          </Card>
        </div>
      </div>
    </>
  );
}
