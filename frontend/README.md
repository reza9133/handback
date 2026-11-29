# Handback frontend

A multi-page web interface for the Handback Intelligent Contract on GenLayer Studionet.

- Contract: `0xEB9cBe5C44D4d54E2127193cDF6e18E1212D074B` ([explorer](https://explorer-studio.genlayer.com/address/0xEB9cBe5C44D4d54E2127193cDF6e18E1212D074B))
- Network: GenLayer Studio Network, chain id 61999 (`0xf22f`), RPC `https://studio.genlayer.com/api`
- Code: <https://github.com/reza9133/handback> · Author: [@amirhp771](https://x.com/amirhp771)

## Pages

| Route | What it does |
| --- | --- |
| `#/` | Landing page with live contract numbers, how it works, a worked example |
| `#/loans` | Every loan read from the contract, filters, open a loan by owner and id |
| `#/loan/<owner>/<id>` | Timeline, item caps, claim and review panel, evidence, deadlines, and the actions your account can take |
| `#/new` | Offer builder: inventory document, live SHA-256, caps, timing, `open_loan` |
| `#/account` | Credit, locked deposits and stakes, deposit and withdraw, solvency check |
| `#/tools` | Hash a document, check an inventory, item masks, GEN and wei, time helper, URL check |
| `#/docs/*` | Eleven documentation pages: overview, quickstart, wallet and network, lifecycle, money flow, evidence, validator review, contract reference, errors, security, FAQ |
| `#/demo` | Recorded video walkthrough and an interactive, simulated 14-step loan |

## Wallets

Wallets are found with EIP-6963 (`eip6963:announceProvider`), written by hand without a wallet kit. The connect button opens a picker of every announced wallet. Disconnect forgets the account in the app and asks the wallet to revoke the site permission (`wallet_revokePermissions`) where the wallet supports it. If the wallet is on another chain the app shows a banner with a one-click switch, which tries `wallet_switchEthereumChain` and falls back to `wallet_addEthereumChain`. Reading works without a wallet.

## Run it

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check, then build into dist/
npm run preview    # serve dist/ on http://localhost:4173
npm run lint
npm test
```

Routing uses a hash (`#/loans`) and the build uses relative paths, so `dist/` works on any static host, from any sub-path, with no rewrite rules. On Cloudflare Pages use root directory `frontend`, build command `npm run build`, output directory `dist`.

Optional environment variables (create `frontend/.env`):

```
VITE_HANDBACK_ADDRESS=0x...   # another deployment of the same contract
VITE_STUDIONET_RPC=https://...  # another RPC endpoint
```

## How it is built

- Vite, React 18, TypeScript (strict), Tailwind with CSS-variable tokens, framer-motion, React Router (hash).
- `genlayer-js` 2.2.0 for calldata encoding and the read and write calls. Money is `BigInt` everywhere; amounts are shown in GEN and are never converted through floating point.
- `src/lib/methods.ts` describes all 20 contract methods; `tests/abi.test.ts` compares it with `artifacts/handback.abi.json`.
- `src/lib/validate.ts` repeats the contract's input rules so mistakes are caught before a transaction. `src/components/loan/ActionPanel.tsx` mirrors the contract's guards to show only what an account can do; every write is simulated first and refusals are shown in plain words.
- The Studionet RPC allows about 60 requests a minute, so reads go through a limiter with caching.
- `src/demo/` holds a TypeScript model of the contract (`simulator.ts`) used by the interactive demo. Its tests replay the figures of the live test report.

See [NOTES.md](NOTES.md) for what has and has not been verified.
