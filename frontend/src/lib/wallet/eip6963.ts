/**
 * Hand-written EIP-6963 (Multi Injected Provider Discovery). No wallet kit involved:
 *  1. listen for `eip6963:announceProvider`
 *  2. dispatch `eip6963:requestProvider` so wallets that loaded earlier announce themselves
 * Each announcement carries its own EIP-1193 provider, so several wallets can coexist without fighting over window.ethereum.
 */

export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?(event: string, listener: (...args: any[]) => void): unknown;
  removeListener?(event: string, listener: (...args: any[]) => void): unknown;
  off?(event: string, listener: (...args: any[]) => void): unknown;
}

export interface Eip6963ProviderInfo {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
}

export interface Eip6963ProviderDetail {
  info: Eip6963ProviderInfo;
  provider: Eip1193Provider;
}

export const LEGACY_RDNS = 'legacy.window.ethereum';

let known: Eip6963ProviderDetail[] = [];
const listeners = new Set<() => void>();
let started = false;

const emit = () => listeners.forEach((l) => l());

function isDetail(value: unknown): value is Eip6963ProviderDetail {
  const d = value as Partial<Eip6963ProviderDetail> | undefined;
  return (
    !!d &&
    !!d.info &&
    typeof d.info.uuid === 'string' &&
    typeof d.info.name === 'string' &&
    typeof d.info.rdns === 'string' &&
    typeof d.info.icon === 'string' &&
    !!d.provider &&
    typeof d.provider.request === 'function'
  );
}

function onAnnounce(event: Event): void {
  const detail = (event as CustomEvent).detail;
  if (!isDetail(detail)) return;
  // A wallet may announce again (page re-requests); keep one entry per uuid and replace stale ones.
  known = [...known.filter((p) => p.info.uuid !== detail.info.uuid), detail].sort((a, b) => a.info.name.localeCompare(b.info.name));
  emit();
}

export function startDiscovery(): void {
  if (typeof window === 'undefined') return;
  if (!started) {
    started = true;
    window.addEventListener('eip6963:announceProvider', onAnnounce as EventListener);
  }
  window.dispatchEvent(new Event('eip6963:requestProvider'));
}

export const getProviders = (): Eip6963ProviderDetail[] => known;

export function subscribeProviders(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Wallets that do not implement EIP-6963 still inject window.ethereum. It is offered only when
 * discovery found nothing, and it is labelled as legacy in the UI.
 */
export function legacyProvider(): Eip6963ProviderDetail | null {
  if (typeof window === 'undefined') return null;
  const injected = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
  if (!injected || typeof injected.request !== 'function') return null;
  return {
    info: { uuid: 'legacy-window-ethereum', name: 'Browser wallet (legacy)', icon: '', rdns: LEGACY_RDNS },
    provider: injected,
  };
}

/** Only render wallet-supplied icons if they are inline images. */
export const safeIcon = (icon: string): string => (/^data:image\/(png|jpeg|jpg|svg\+xml|webp|gif);/i.test(icon) ? icon : '');

export function addListener(provider: Eip1193Provider, event: string, handler: (...args: any[]) => void): () => void {
  provider.on?.(event, handler);
  return () => {
    if (typeof provider.removeListener === 'function') provider.removeListener(event, handler);
    else if (typeof provider.off === 'function') provider.off(event, handler);
  };
}
