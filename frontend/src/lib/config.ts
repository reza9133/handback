/** Network and project constants. The contract address is the Studionet deployment; override with VITE_HANDBACK_ADDRESS. */
const DEFAULT_ADDRESS = '0xEB9cBe5C44D4d54E2127193cDF6e18E1212D074B';

function pickAddress(): `0x${string}` {
  const fromEnv = import.meta.env.VITE_HANDBACK_ADDRESS?.trim();
  return (fromEnv && /^0x[0-9a-fA-F]{40}$/.test(fromEnv) ? fromEnv : DEFAULT_ADDRESS) as `0x${string}`;
}

export const CONTRACT_ADDRESS = pickAddress();
export const CONTRACT_VERSION = '0.1.0';
export const CONTRACT_SOURCE_SHA256 = '0b3f399d0c17f1fc33d5f985a97cb15a028718e394315b51b1def873cd1824c2';

export const CHAIN_ID = 61999;
export const CHAIN_ID_HEX = '0xf22f';
export const CHAIN_NAME = 'GenLayer Studio Network';
export const RPC_URL = import.meta.env.VITE_STUDIONET_RPC?.trim() || 'https://studio.genlayer.com/api';
export const EXPLORER_BASE = 'https://explorer-studio.genlayer.com';

export const explorerAddress = (address: string) => `${EXPLORER_BASE}/address/${address}`;
export const explorerTx = (hash: string) => `${EXPLORER_BASE}/tx/${hash}`;

export const LINKS = {
  github: 'https://github.com/reza9133/handback',
  x: 'https://x.com/amirhp771',
  genlayer: 'https://www.genlayer.com',
  genlayerDocs: 'https://docs.genlayer.com',
  contractExplorer: explorerAddress(CONTRACT_ADDRESS),
  liveReport: 'https://github.com/reza9133/handback/blob/main/reports/live-e2e-20261126T183502Z.md',
} as const;

/** Parameters for wallet_addEthereumChain. */
export const ADD_CHAIN_PARAMS = {
  chainId: CHAIN_ID_HEX,
  chainName: CHAIN_NAME,
  nativeCurrency: { name: 'GEN Token', symbol: 'GEN', decimals: 18 },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: [EXPLORER_BASE],
} as const;

/** Studionet allows roughly 60 requests per minute per IP, so every read goes through a limiter. */
export const RPC_MIN_GAP_MS = 900;

/** Names of well-known chains, only used to make the wrong-network message friendlier. */
export const KNOWN_CHAINS: Record<number, string> = {
  1: 'Ethereum Mainnet',
  10: 'Optimism',
  56: 'BNB Smart Chain',
  137: 'Polygon',
  8453: 'Base',
  42161: 'Arbitrum One',
  43114: 'Avalanche C-Chain',
  11155111: 'Sepolia',
  61999: 'GenLayer Studionet',
};
