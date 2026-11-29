import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ADD_CHAIN_PARAMS, CHAIN_ID, CHAIN_ID_HEX, KNOWN_CHAINS } from '../config';
import { invalidateReads } from '../chain';
import {
  addListener,
  getProviders,
  legacyProvider,
  startDiscovery,
  subscribeProviders,
} from './eip6963';
import type { Eip1193Provider, Eip6963ProviderDetail } from './eip6963';

const STORAGE_KEY = 'handback.wallet.rdns';

export type WalletStatus = 'disconnected' | 'connecting' | 'connected';

export interface WalletInfo {
  name: string;
  icon: string;
  rdns: string;
  uuid: string;
}

interface WalletContextValue {
  status: WalletStatus;
  account: string | null;
  chainId: number | null;
  wallet: WalletInfo | null;
  provider: Eip1193Provider | null;
  providers: Eip6963ProviderDetail[];
  /** True once the first discovery window closed, so the UI can tell "still looking" from "none installed". */
  discoveryDone: boolean;
  isCorrectNetwork: boolean;
  chainName: string | null;
  error: string | null;
  notice: string | null;
  switching: boolean;
  modalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  connect: (detail: Eip6963ProviderDetail) => Promise<boolean>;
  disconnect: () => Promise<void>;
  switchNetwork: () => Promise<boolean>;
  clearNotice: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

const readStored = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};
const writeStored = (rdns: string | null) => {
  try {
    if (rdns) localStorage.setItem(STORAGE_KEY, rdns);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be blocked; the session still works */
  }
};

const parseChainId = (value: unknown): number | null => {
  if (typeof value === 'string' && value.startsWith('0x')) return parseInt(value, 16);
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  if (typeof value === 'number') return value;
  return null;
};

const errorCode = (e: unknown): number | string | undefined => (e as { code?: number | string })?.code;
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e));

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const announced = useSyncExternalStore(subscribeProviders, getProviders, getProviders);
  const [discoveryDone, setDiscoveryDone] = useState(false);
  const [status, setStatus] = useState<WalletStatus>('disconnected');
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [provider, setProvider] = useState<Eip1193Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const cleanup = useRef<Array<() => void>>([]);
  const providerRef = useRef<Eip1193Provider | null>(null);

  const providers = useMemo(() => {
    if (announced.length > 0) return announced;
    const legacy = legacyProvider();
    return legacy ? [legacy] : [];
  }, [announced]);

  const detach = useCallback(() => {
    cleanup.current.forEach((fn) => fn());
    cleanup.current = [];
  }, []);

  const resetState = useCallback(() => {
    detach();
    providerRef.current = null;
    setProvider(null);
    setAccount(null);
    setChainId(null);
    setWallet(null);
    setStatus('disconnected');
    writeStored(null);
    invalidateReads();
  }, [detach]);

  const attach = useCallback(
    (p: Eip1193Provider) => {
      detach();
      cleanup.current = [
        addListener(p, 'accountsChanged', (accounts: unknown) => {
          const list = Array.isArray(accounts) ? (accounts as string[]) : [];
          if (list.length === 0) {
            resetState();
            setNotice('Your wallet disconnected this site.');
          } else {
            setAccount(list[0]);
          }
        }),
        addListener(p, 'chainChanged', (id: unknown) => setChainId(parseChainId(id))),
        addListener(p, 'disconnect', () => {
          resetState();
          setNotice('The wallet connection was closed.');
        }),
      ];
    },
    [detach, resetState],
  );

  const connect = useCallback(
    async (detail: Eip6963ProviderDetail): Promise<boolean> => {
      setError(null);
      setNotice(null);
      setStatus('connecting');
      try {
        const accounts = (await detail.provider.request({ method: 'eth_requestAccounts' })) as string[];
        if (!accounts?.length) throw new Error('The wallet returned no accounts.');
        const id = parseChainId(await detail.provider.request({ method: 'eth_chainId' }));
        providerRef.current = detail.provider;
        setProvider(detail.provider);
        setAccount(accounts[0]);
        setChainId(id);
        setWallet({ name: detail.info.name, icon: detail.info.icon, rdns: detail.info.rdns, uuid: detail.info.uuid });
        setStatus('connected');
        writeStored(detail.info.rdns);
        attach(detail.provider);
        setModalOpen(false);
        return true;
      } catch (e) {
        resetState();
        const code = errorCode(e);
        if (code === 4001) setError('You closed the wallet prompt. Pick a wallet and try again when you are ready.');
        else if (code === -32002) setError('Your wallet already has a connection request open. Open the wallet and finish it.');
        else setError(errorText(e));
        return false;
      }
    },
    [attach, resetState],
  );

  const disconnect = useCallback(async () => {
    const p = providerRef.current;
    let revoked = false;
    // EIP-1193 has no disconnect call. The honest sequence: drop our listeners and state, forget the wallet,
    // and ask the wallet to revoke this site's account permission where it supports that (EIP-2255).
    if (p) {
      try {
        await withTimeout(p.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }), 4000);
        revoked = true;
      } catch {
        revoked = false;
      }
    }
    resetState();
    setError(null);
    setNotice(
      revoked
        ? 'Disconnected. This site\'s access to your account was revoked in the wallet.'
        : 'Disconnected from this site. Your wallet does not support revoking access programmatically, so the site may still be listed under connected sites there.',
    );
  }, [resetState]);

  const switchNetwork = useCallback(async (): Promise<boolean> => {
    const p = providerRef.current;
    if (!p) return false;
    setSwitching(true);
    setError(null);
    try {
      try {
        await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_ID_HEX }] });
      } catch (e) {
        const code = errorCode(e);
        const text = errorText(e);
        // 4902: the chain is unknown to the wallet. Some wallets report that as -32603 or a plain message.
        if (code === 4902 || code === -32603 || /unrecognized chain|not been added|unknown chain|try adding/i.test(text)) {
          await p.request({ method: 'wallet_addEthereumChain', params: [ADD_CHAIN_PARAMS] });
        } else throw e;
      }
      const id = parseChainId(await p.request({ method: 'eth_chainId' }));
      setChainId(id);
      return id === CHAIN_ID;
    } catch (e) {
      if (errorCode(e) === 4001) setError('You declined the network switch. Handback can only send transactions on GenLayer Studionet.');
      else setError(`Could not switch network: ${errorText(e)}`);
      return false;
    } finally {
      setSwitching(false);
    }
  }, []);

  // Discovery + silent restore of the last wallet (eth_accounts never opens a prompt).
  useEffect(() => {
    startDiscovery();
    const timer = setTimeout(() => setDiscoveryDone(true), 900);
    return () => clearTimeout(timer);
  }, []);

  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    const rdns = readStored();
    if (!rdns) {
      restored.current = true;
      return;
    }
    const detail = providers.find((p) => p.info.rdns === rdns);
    if (!detail) {
      if (discoveryDone) {
        restored.current = true;
        writeStored(null);
      }
      return;
    }
    restored.current = true;
    (async () => {
      try {
        const accounts = (await detail.provider.request({ method: 'eth_accounts' })) as string[];
        if (!accounts?.length) {
          writeStored(null);
          return;
        }
        const id = parseChainId(await detail.provider.request({ method: 'eth_chainId' }));
        providerRef.current = detail.provider;
        setProvider(detail.provider);
        setAccount(accounts[0]);
        setChainId(id);
        setWallet({ name: detail.info.name, icon: detail.info.icon, rdns: detail.info.rdns, uuid: detail.info.uuid });
        setStatus('connected');
        attach(detail.provider);
      } catch {
        writeStored(null);
      }
    })();
  }, [providers, discoveryDone, attach]);

  useEffect(() => () => detach(), [detach]);

  const value: WalletContextValue = {
    status,
    account,
    chainId,
    wallet,
    provider,
    providers,
    discoveryDone,
    isCorrectNetwork: status === 'connected' && chainId === CHAIN_ID,
    chainName: chainId == null ? null : (KNOWN_CHAINS[chainId] ?? `chain ${chainId}`),
    error,
    notice,
    switching,
    modalOpen,
    openModal: () => {
      setError(null);
      startDiscovery();
      setModalOpen(true);
    },
    closeModal: () => setModalOpen(false),
    connect,
    disconnect,
    switchNetwork,
    clearNotice: () => setNotice(null),
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside <WalletProvider>');
  return ctx;
}
