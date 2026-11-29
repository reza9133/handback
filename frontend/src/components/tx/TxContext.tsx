import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { explorerTx } from '../../lib/config';
import { describeError } from '../../lib/errors';
import type { Explained } from '../../lib/errors';
import { sendWrite } from '../../lib/chain';
import type { WriteOutcome, WritePhase } from '../../lib/chain';
import { useWallet } from '../../lib/wallet/WalletContext';
import { Icon } from '../Icon';
import { OrbitSpinner, SealSpinner } from '../Spinners';
import { Button, HashChip, Modal } from '../ui';

type Arg = string | number | bigint;

export interface TxRequest {
  title: string;
  method: string;
  args?: Arg[];
  value?: bigint;
  /** One sentence on what will happen. */
  summary?: ReactNode;
  /** Decoded view of what is being sent. */
  rows?: { label: string; value: ReactNode }[];
  confirmLabel?: string;
  onSuccess?: () => void;
}

interface TxContextValue {
  run: (request: TxRequest) => void;
}

const TxContext = createContext<TxContextValue | null>(null);

type Stage = 'review' | 'running' | 'success' | 'failed';

const STEPS = ['Dry run', 'Sign in wallet', 'Submit', 'Validators agree', 'Recorded'];

function stepIndex(phase: WritePhase | null): number {
  if (!phase) return -1;
  switch (phase.kind) {
    case 'simulating':
      return 0;
    case 'signing':
      return 1;
    case 'submitted':
      return 2;
    case 'consensus':
      return 3;
    case 'done':
      return 4;
  }
}

function Stepper({ phase, failed }: { phase: WritePhase | null; failed: boolean }) {
  const current = stepIndex(phase);
  return (
    <ol className="space-y-3" aria-label="Transaction progress">
      {STEPS.map((label, i) => {
        const done = i < current || (i === current && phase?.kind === 'done');
        const active = i === current && phase?.kind !== 'done';
        return (
          <li key={label} className="flex items-center gap-3 text-sm">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
                done ? 'border-ok bg-ok text-white' : active ? (failed ? 'border-bad text-bad' : 'border-cobalt bg-cobalt-50 text-cobalt') : 'border-line-strong text-muted'
              }`}
            >
              {done ? <Icon name="check" size={14} /> : i + 1}
            </span>
            <span className={done ? 'text-ink' : active ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
            {active && !failed && (
              <span className="ml-auto text-xs text-muted">
                {phase?.kind === 'consensus' ? phase.status.toLowerCase() : phase?.kind === 'signing' ? 'check your wallet' : ''}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function TxProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const [req, setReq] = useState<TxRequest | null>(null);
  const [stage, setStage] = useState<Stage>('review');
  const [phase, setPhase] = useState<WritePhase | null>(null);
  const [error, setError] = useState<Explained | null>(null);
  const [outcome, setOutcome] = useState<WriteOutcome | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = useCallback(
    (request: TxRequest) => {
      if (wallet.status !== 'connected') {
        wallet.openModal();
        return;
      }
      setReq(request);
      setStage('review');
      setPhase(null);
      setError(null);
      setOutcome(null);
    },
    [wallet],
  );

  const close = useCallback(() => {
    abort.current?.abort();
    setReq(null);
  }, []);

  const confirm = useCallback(async () => {
    if (!req || !wallet.provider || !wallet.account) return;
    setStage('running');
    setError(null);
    abort.current = new AbortController();
    try {
      const result = await sendWrite({
        provider: wallet.provider,
        account: wallet.account,
        method: req.method,
        args: req.args,
        value: req.value,
        onPhase: setPhase,
        signal: abort.current.signal,
      });
      setOutcome(result);
      if (result.ok) {
        setStage('success');
        req.onSuccess?.();
      } else {
        setStage('failed');
      }
    } catch (e) {
      setError(describeError(e));
      setStage('failed');
    }
  }, [req, wallet.provider, wallet.account]);

  const value = useMemo(() => ({ run }), [run]);
  const wrong = wallet.status === 'connected' && !wallet.isCorrectNetwork;
  const submitted = phase && phase.kind !== 'simulating' && phase.kind !== 'signing';

  return (
    <TxContext.Provider value={value}>
      {children}
      <Modal
        open={!!req}
        onClose={close}
        dismissible={stage !== 'running' || !!submitted}
        title={req?.title ?? ''}
        footer={
          stage === 'review' ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">Your wallet will ask you to confirm. Studionet GEN has no real value.</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={close}>
                  Cancel
                </Button>
                {wrong ? (
                  <Button variant="brass" loading={wallet.switching} onClick={() => void wallet.switchNetwork()} data-testid="tx-switch-network">
                    Switch network
                  </Button>
                ) : (
                  <Button onClick={() => void confirm()} data-testid="tx-confirm">
                    {req?.confirmLabel ?? 'Confirm in wallet'}
                  </Button>
                )}
              </div>
            </div>
          ) : stage === 'running' ? (
            <div className="flex justify-end">
              {submitted ? (
                <Button variant="ghost" onClick={close}>
                  Stop watching
                </Button>
              ) : (
                <span className="text-xs text-muted">Waiting for you…</span>
              )}
            </div>
          ) : (
            <div className="flex justify-end">
              <Button onClick={close} data-testid="tx-close">
                Close
              </Button>
            </div>
          )
        }
      >
        {req && stage === 'review' && (
          <div>
            {wrong && (
              <div className="mb-4 rounded-xl border border-warn/30 bg-warn-50 p-3 text-sm text-ink-2" role="alert">
                <strong className="text-ink">Switch network first.</strong> Your wallet is on {wallet.chainName}. Handback sends transactions on GenLayer Studionet only.
              </div>
            )}
            {req.summary && <p className="text-[15px] leading-relaxed text-ink-2">{req.summary}</p>}
            {req.rows && (
              <dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-paper-2/50 text-sm">
                {req.rows.map((r) => (
                  <div key={r.label} className="flex items-start justify-between gap-4 px-4 py-2.5">
                    <dt className="shrink-0 text-muted">{r.label}</dt>
                    <dd className="min-w-0 text-right font-medium text-ink">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-4 text-xs text-muted">
              Contract call: <code className="rounded bg-paper-2 px-1.5 py-0.5 font-mono">{req.method}</code>. Before the wallet opens, the call is simulated on Studionet, so most mistakes are caught for free.
            </p>
          </div>
        )}

        {req && stage === 'running' && (
          <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="grid place-items-center">
              {req.method === 'review_claim' && phase?.kind === 'consensus' ? <OrbitSpinner size={132} /> : <SealSpinner size={96} label="Processing" />}
            </div>
            <div>
              <Stepper phase={phase} failed={false} />
              {req.method === 'review_claim' && (
                <p className="mt-4 text-xs leading-relaxed text-muted">
                  Validators are fetching the committed documents and classifying only the disputed items. This usually takes a minute or more.
                </p>
              )}
              {phase && 'hash' in phase && (
                <div className="mt-4">
                  <p className="mb-1 text-xs text-muted">Transaction</p>
                  <HashChip hash={phase.hash} />
                  <a className="ml-2 inline-flex items-center gap-1 text-xs text-cobalt hover:underline" href={explorerTx(phase.hash)} target="_blank" rel="noreferrer">
                    Explorer <Icon name="external" size={12} />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {req && stage === 'success' && outcome && (
          <div className="grid place-items-center py-4 text-center" data-testid="tx-success">
            <motion.div
              initial={{ scale: 1.8, rotate: -16, opacity: 0 }}
              animate={{ scale: 1, rotate: -6, opacity: 1 }}
              transition={{ type: 'spring', damping: 12, stiffness: 180 }}
              className="grid h-24 w-24 place-items-center rounded-full border-[3px] border-double border-ok text-ok"
            >
              <Icon name="check" size={42} />
            </motion.div>
            <h3 className="mt-5 text-2xl font-semibold">Recorded on Studionet</h3>
            <p className="mt-1 text-sm text-muted">
              Status: <strong>{outcome.status.toLowerCase()}</strong>. The page will refresh with the new state.
            </p>
            <div className="mt-4">
              <HashChip hash={outcome.hash} />
              <a className="ml-2 inline-flex items-center gap-1 text-xs text-cobalt hover:underline" href={explorerTx(outcome.hash)} target="_blank" rel="noreferrer">
                View on explorer <Icon name="external" size={12} />
              </a>
            </div>
          </div>
        )}

        {req && stage === 'failed' && (
          <div role="alert" data-testid="tx-failed">
            <div className="flex items-start gap-3 rounded-xl border border-bad/30 bg-bad-50 p-4">
              <Icon name="warn" size={20} className="mt-0.5 shrink-0 text-bad" />
              <div className="text-sm">
                <p className="font-semibold text-ink">{error ? error.title : 'The contract did not accept this call'}</p>
                <p className="mt-1 leading-relaxed text-ink-2">
                  {error ? error.detail : outcome?.message ?? `The transaction was decided (${outcome?.status.toLowerCase() ?? 'unknown'}) but the contract call did not succeed. Check the transaction in the explorer.`}
                </p>
              </div>
            </div>
            {outcome && (
              <div className="mt-4">
                <HashChip hash={outcome.hash} />
                <a className="ml-2 inline-flex items-center gap-1 text-xs text-cobalt hover:underline" href={explorerTx(outcome.hash)} target="_blank" rel="noreferrer">
                  View on explorer <Icon name="external" size={12} />
                </a>
              </div>
            )}
            {error?.kind === 'rejected' && <p className="mt-3 text-xs text-muted">Nothing was sent. You can close this and try again.</p>}
          </div>
        )}
      </Modal>
    </TxContext.Provider>
  );
}

export function useTx(): TxContextValue {
  const ctx = useContext(TxContext);
  if (!ctx) throw new Error('useTx must be used inside <TxProvider>');
  return ctx;
}
