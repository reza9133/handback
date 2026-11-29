# Verification notes

What was checked, and what could not be.

## Checked

- `tsc --noEmit` strict, `eslint`, and 98 Vitest tests pass; `vite build` succeeds.
- The 20 methods in `src/lib/methods.ts` match `artifacts/handback.abi.json` (name, arguments, payable).
- `src/demo/simulator.ts` reproduces the figures in the contract's live report (loan A: deposit 0.002 GEN, deducted 450000000000000 wei on items 2 and 5, returned 1550000000000000; loan C: stake forfeited 300000000000000). Tests also check conservation of funds on every path, all 16 x 5 demo choices, and that the UI's guard logic (`actionsFor`) agrees with the simulator.
- Browser run in headless Chromium at 1366 and 390 pixel widths: every page, all 11 docs pages and the demo render, with no console errors and no horizontal overflow on phones.
- With a mock EIP-6963 wallet (two wallets announced): the picker lists both, connect works, a wrong-network banner appears with a switch button, the switch falls back to adding the chain when the wallet does not know it, the banner goes away, disconnect calls `wallet_revokePermissions` and the app stays disconnected after a reload.
- With a mock JSON-RPC that answers `gen_call` from the simulator (calldata is decoded and encoded with `genlayer-js` itself): loan list, loan detail for offered, on-loan, claim-open, review-ready, settled and cancelled loans, account and stats. A refused dry run shows the contract's message and never opens the wallet.

## Not verified (please check on the real network)

- This build environment cannot reach `studio.genlayer.com`, so no read or write was run against the real Studionet contract. The mock answers only prove that the app encodes calls and decodes values as `genlayer-js` 2.2.0 does.
- The write path after the wallet signs: waiting for the transaction, and reading the outcome from the receipt (`statusName`, `txExecutionResultName`, `consensus_data.leader_receipt`), follows the `genlayer-js` types but was never run against a real consensus round. Fee estimation falls back to a plain estimate if the first call fails.
- Real wallets were not tested, only mock EIP-6963 wallets. Some wallets do not implement `wallet_revokePermissions`; then Disconnect only forgets the account inside this site, and the wallet's own connected-sites list is where the permission is removed.
- Only Chromium was used. Firefox and Safari were not run.
- The review step (`review_claim`) is not dry-run first, because it triggers validator consensus. A failed review shows the error reported by the network.

## The demo

- The interactive demo is a simulation of the contract's rules with made-up people, links and amounts. No network or wallet is involved. The page says so in a banner and the video's own captions say it uses a simulated wallet.
- The video (`public/media/handback-demo.mp4`) was recorded from this site with a simulated wallet and sample loans on a mock RPC. Nothing in it is on-chain.
