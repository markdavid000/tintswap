---
date: 2026-12-30
branch: feat/privacy-contracts
base: dev
scenario-impact: none until the owner upgrades the pool and deploys the three new contracts; the screens come in a later step
---

# Scheduled buys, balance proofs and hidden limit orders (contracts and keeper)

The contracts behind three new privacy tools: buy on a schedule with a hidden budget, prove you hold at least an amount without showing your balance, and place a limit order whose amount and price stay hidden. A keeper runs due buys and tries open orders every 30 minutes.

## Changes

- `TintSwapPool` 1.1.0: `swapEncrypted(SwapRequestEncrypted, priceUpdates)` takes `euint64` handles the caller may read (`FHE.isSenderAllowed`) and runs the same internal `_swap` as `swap`. Storage unchanged. `ITintSwapPool` gains `swapEncrypted`, `prices()` and `HandleNotAllowed`.
- `TintPlans` (UUPS): created by `confidentialTransferAndCall` of the budget; the same call carries token out, interval (at least 1 hour), end date and a hidden amount per run. `run(planId, priceUpdates)` is open to anyone when due and spends `FHE.min(amountPerRun, budgetLeft)`; whatever the pool could not swap goes back into the budget. `cancel` returns the rest (owner any time, anyone after the end). 3 active per address, 50 in total.
- `TintLimitOrders` (UUPS): hidden amount and hidden limit price (8 decimals, price of the sold token in the bought one for a sell, of the bought token in the sold one for a buy), expiry at most 7 days. `tryFill` computes the hit and not-yet-filled, swaps `FHE.select(go, amount, 0)` through `swapEncrypted` and keeps an encrypted filled flag. 3 open per address, 30 in total.
- `TintProofs` (UUPS): after the holder grants the contract access to their balance with `ACL.allow`, `prove(token, threshold)` makes `FHE.ge(balance, threshold)` publicly decryptable; `finalize(proofId, result, decryptionProof)` checks it with `FHE.checkSignatures` and stores it once.
- `PlanRan`, `PlanCancelled`, `OrderTried` and `OrderCancelled` carry the hidden amount that was paid out, readable only by the owner. `TintProofs` holds at most 50 proofs waiting to be finalized (`TooManyPending`).
- Hidden terms inside the transfer-and-call data are verified for the account whose tokens arrived (`PoolJobs.inputFrom`), so nobody can replay another person's hidden amount or limit into their own plan or order and read it.
- Keeper: `scripts/keeper.ts` (`keeper:bsc-testnet`) and `.github/workflows/keeper.yml` every 30 minutes. Runs due plans, tries open orders with a fresh Pyth Pro update, returns what is left in ended plans and expired orders, and posts waiting proof ids to `PROOFS_FINALIZE_URL` when that repository variable is set.
- Top-up: the hourly top-up also refills the keeper wallet (floor 0.02, target 0.05 test BNB) when the repository variable `KEEPER_ADDRESS` is set.
- Tests: proxy deployments in tests now go through one queue (`test/fixtures.ts`), because the extra suites made OpenZeppelin's manifest lock collide.
- Scripts: `upgrade-pool:bsc-testnet`, `deploy-privacy:bsc-testnet`. Exports: `tintPlansAbi`, `tintLimitOrdersAbi`, `tintProofsAbi`, and `plans`, `limitOrders`, `proofs` on `bscTestnetDeployment` (null until deployed).

## Removed

- Nothing.

## Verification

- Hardhat: every function and revert path of the three contracts and `swapEncrypted`, wrong-account reads refused for amounts, budgets, limits, the filled flag and the shared balance, HCU limits for `run` and `tryFill`, keeper runs against local contracts. Contract line coverage 100% on the new files.
- `pnpm --filter @tintswap/contracts slither` (slither-analyzer 0.11.6) reports no medium or higher issues.
- `validate-upgrades` passes for all contracts. Not done by me: the fork rehearsal of the pool upgrade and a run on BSC testnet.
