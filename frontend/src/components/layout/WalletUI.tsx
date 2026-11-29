import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CHAIN_ID, CHAIN_NAME, RPC_URL, explorerAddress } from '../../lib/config';
import { shortAddr } from '../../lib/format';
import { safeIcon } from '../../lib/wallet/eip6963';
import type { Eip6963ProviderDetail } from '../../lib/wallet/eip6963';
import { useWallet } from '../../lib/wallet/WalletContext';
import { Icon } from '../Icon';
import { ButtonSpinner, HashSpinner } from '../Spinners';
import { Button, CopyButton, Modal } from '../ui';
import { Link } from 'react-router-dom';

function WalletIcon({ icon, name, size = 28 }: { icon: string; name: string; size?: number }) {
  const src = safeIcon(icon);
  return src ? (
    <img src={src} alt="" width={size} height={size} className="rounded-lg" style={{ width: size, height: size }} />
  ) : (
    <span className="grid place-items-center rounded-lg bg-cobalt-50 font-display font-semibold text-cobalt" style={{ width: size, height: size }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function WalletButton() {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (w.status === 'connecting') {
    return (
      <Button variant="primary" disabled data-testid="wallet-connecting">
        <ButtonSpinner /> Connecting…
      </Button>
    );
  }

  if (w.status !== 'connected' || !w.account) {
    return (
      <Button variant="primary" onClick={w.openModal} data-testid="connect-wallet">
        <Icon name="wallet" size={16} /> <span>Connect<span className="hidden sm:inline"> wallet</span></span>
      </Button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="wallet-pill"
        className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface py-1.5 pl-2 pr-2.5 text-sm font-semibold shadow-card transition hover:border-cobalt/50"
      >
        {w.wallet && <WalletIcon icon={w.wallet.icon} name={w.wallet.name} size={22} />}
        <span className="font-mono text-[13px]">{shortAddr(w.account)}</span>
        <span
          className={`h-2 w-2 rounded-full ${w.isCorrectNetwork ? 'bg-ok' : 'bg-warn'}`}
          title={w.isCorrectNetwork ? 'GenLayer Studionet' : 'Wrong network'}
        />
        <Icon name="chevronDown" size={14} className="text-muted" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.12 }}
            className="card absolute right-0 z-[70] mt-2 w-72 overflow-hidden"
          >
            <div className="border-b border-line p-4">
              <div className="flex items-center gap-3">
                {w.wallet && <WalletIcon icon={w.wallet.icon} name={w.wallet.name} />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{w.wallet?.name ?? 'Wallet'}</p>
                  <p className="truncate font-mono text-xs text-muted" title={w.account}>
                    {w.account}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <CopyButton value={w.account} label="Copy address" />
                <a className="inline-flex items-center gap-1 text-muted hover:text-cobalt" href={explorerAddress(w.account)} target="_blank" rel="noreferrer">
                  Explorer <Icon name="external" size={12} />
                </a>
              </div>
            </div>
            <div className="border-b border-line p-4 text-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Network</p>
              {w.isCorrectNetwork ? (
                <p className="mt-1 flex items-center gap-2 font-medium text-ok">
                  <span className="h-2 w-2 rounded-full bg-ok" /> {CHAIN_NAME} · {CHAIN_ID}
                </p>
              ) : (
                <div className="mt-1">
                  <p className="flex items-center gap-2 font-medium text-warn">
                    <span className="h-2 w-2 rounded-full bg-warn" /> {w.chainName ?? 'Unknown network'}
                  </p>
                  <Button className="mt-2 w-full" small variant="brass" loading={w.switching} onClick={() => void w.switchNetwork()}>
                    Switch to GenLayer Studionet
                  </Button>
                </div>
              )}
            </div>
            <div className="p-2">
              <Link to="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-2 hover:bg-paper-2">
                <Icon name="coin" size={16} /> Credit &amp; withdrawals
              </Link>
              <button
                type="button"
                role="menuitem"
                data-testid="disconnect-wallet"
                onClick={() => {
                  setOpen(false);
                  void w.disconnect();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-bad hover:bg-bad-50"
              >
                <Icon name="power" size={16} /> Disconnect
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProviderRow({ detail, busy, onPick }: { detail: Eip6963ProviderDetail; busy: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={busy}
      data-testid={`wallet-option-${detail.info.rdns}`}
      className="group flex w-full items-center gap-3 rounded-xl border border-line-strong bg-surface p-3 text-left transition hover:border-cobalt/60 hover:shadow-lift disabled:opacity-60"
    >
      <WalletIcon icon={detail.info.icon} name={detail.info.name} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{detail.info.name}</span>
        <span className="block truncate font-mono text-[11px] text-muted">{detail.info.rdns}</span>
      </span>
      {busy ? <ButtonSpinner tone="dark" /> : <Icon name="arrowRight" size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-cobalt" />}
    </button>
  );
}

export function WalletModal() {
  const w = useWallet();
  const [picked, setPicked] = useState<string | null>(null);
  const legacyOnly = w.providers.length > 0 && w.providers.every((p) => p.info.rdns === 'legacy.window.ethereum');

  return (
    <Modal open={w.modalOpen} onClose={w.closeModal} title="Connect a wallet">
      <p className="text-sm leading-relaxed text-ink-2">
        Handback finds your wallets with <strong>EIP-6963</strong>, so every installed wallet shows up here and you choose which one to use. Nothing is sent until
        you confirm in the wallet.
      </p>

      <div className="mt-5 space-y-2.5">
        {w.providers.map((p) => (
          <ProviderRow
            key={p.info.uuid}
            detail={p}
            busy={w.status === 'connecting' && picked === p.info.uuid}
            onPick={() => {
              setPicked(p.info.uuid);
              void w.connect(p);
            }}
          />
        ))}
        {w.providers.length === 0 && !w.discoveryDone && (
          <div className="grid place-items-center gap-3 rounded-xl border border-dashed border-line-strong py-8">
            <HashSpinner label="Looking for wallets" />
            <p className="text-sm text-muted">Looking for installed wallets…</p>
          </div>
        )}
        {w.providers.length === 0 && w.discoveryDone && (
          <div className="rounded-xl border border-dashed border-line-strong bg-paper-2/60 p-5 text-center" data-testid="no-wallet">
            <p className="font-display text-lg font-semibold">No wallet detected</p>
            <p className="mt-1 text-sm text-muted">
              Install an EVM wallet extension (MetaMask, Rabby, Coinbase Wallet, …), reload this page, then connect. You can read every loan without a wallet.
            </p>
          </div>
        )}
      </div>

      {legacyOnly && (
        <p className="mt-3 rounded-lg bg-warn-50 px-3 py-2 text-xs text-warn">
          Your wallet does not announce itself with EIP-6963, so Handback is offering the legacy <code>window.ethereum</code> provider instead.
        </p>
      )}
      {w.error && (
        <p className="mt-4 rounded-lg border border-bad/25 bg-bad-50 px-3 py-2 text-sm text-bad" role="alert" data-testid="wallet-error">
          {w.error}
        </p>
      )}

      <div className="mt-5 rounded-xl border border-line bg-paper-2/60 p-4 text-xs leading-relaxed text-muted">
        <p className="font-semibold text-ink-2">Network</p>
        <p className="mt-1">
          Handback runs on <strong className="text-ink-2">{CHAIN_NAME}</strong> (chain id {CHAIN_ID}, RPC <span className="font-mono">{RPC_URL}</span>). If your wallet is on another network
          you will see a switch prompt right after connecting.
        </p>
      </div>
    </Modal>
  );
}

export function NetworkBanner() {
  const w = useWallet();
  if (w.status !== 'connected' || w.isCorrectNetwork) return null;
  return (
    <div className="sticky top-[68px] z-40 border-b border-warn/30 bg-warn-50" role="alert" data-testid="network-banner">
      <div className="container-page flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 text-sm text-ink-2">
          <Icon name="warn" size={20} className="mt-0.5 shrink-0 text-warn" />
          <p>
            <strong className="text-ink">Wrong network.</strong> Your wallet is on <strong>{w.chainName}</strong>. Handback needs <strong>{CHAIN_NAME}</strong> (chain {CHAIN_ID}) to send
            transactions — reading loans still works.
            {w.error && <span className="mt-1 block text-bad">{w.error}</span>}
          </p>
        </div>
        <Button variant="brass" loading={w.switching} onClick={() => void w.switchNetwork()} data-testid="switch-network">
          Switch to Studionet
        </Button>
      </div>
    </div>
  );
}

export function WalletNotice() {
  const w = useWallet();
  const { notice, clearNotice } = w;
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearNotice, 9000);
    return () => clearTimeout(id);
  }, [notice, clearNotice]);
  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="card fixed bottom-5 right-5 z-[90] flex max-w-sm items-start gap-3 p-4 text-sm"
          role="status"
          data-testid="wallet-notice"
        >
          <Icon name="power" size={18} className="mt-0.5 shrink-0 text-brass-600" />
          <p className="text-ink-2">{notice}</p>
          <button type="button" onClick={clearNotice} aria-label="Dismiss" className="-mr-1 rounded p-1 text-muted hover:text-ink">
            <Icon name="close" size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
