---
date: 2027-01-01
branch: feat/one-confirmation
base: dev
scenario-impact: none
---

# One wallet confirmation per action, where the wallet can do it

A first swap, limit order, scheduled buy or shield now asks the wallet once instead of once per step, on wallets that report atomic batching for BNB Chain testnet. Everywhere else nothing changes. Built from [ADR-2027-01-01-one-confirmation](../adr/ADR-2027-01-01-one-confirmation.md).

## Changes

- `src/hooks/use-wallet-batch.ts`: reads `useCapabilities` for chain 97. `willBatch(mode)` is true when `atomic.status` is `supported` or `ready` and the person did not ask for steps. `sendBatch(calls, report)` checks the whole batch with `simulateCalls` (`eth_simulateV1`; skipped only when the node does not have the method), sends it with `sendCalls({ forceAtomic: true })`, waits with `waitForCallsStatus` (3 minutes) and returns the last receipt's hash and every receipt's logs. A failed status or reverted receipt throws with the batch id. A single call goes as a plain `sendTransaction`, so a returning user (operators already set) is never asked to switch to a smart account for nothing.
- `src/lib/wallet-calls.ts`: `missingOperators` (parallel `isOperator` reads), `operatorCall` (365-day `setOperator`), `shieldCalls` (ERC-20 `allowance` read, then `approve(0)` if an old smaller approval exists, exact `approve`, `wrap`), the same steps the Zama SDK's `shield` takes.
- Swap (`use-swap.ts`): batch path sends `[approve?, wrap?, setOperator?, setOperator?, swap]`. Encryption runs first, in parallel with the reads; the Pyth update is fetched last, right before the prompt. The unwrap and finalize of a visible swap stay separate (finalize needs the unwrap's public reveal). The sequential path is today's, with the operator reads now done together.
- Limit orders and scheduled buys (`use-place-order.ts`, `use-create-plan.ts`): batch path sends `[setOperator?, setOperator?, create]`. `letJobMove` now uses `missingOperators`.
- Shield (`use-shield.ts`): ERC-20 shield batch path sends `[approve(0)?, approve, wrap]` built from the ABIs; the SDK's `shield` stays for the sequential path. BNB shield and unshield are unchanged.
- "Confirm step by step": after the one-confirmation prompt is turned down (wallet cancel 4001, declined smart account switch 5750, chain not enabled 5710, atomicity not supported 5760), the swap review, limit form, scheduled form and shield card show a quiet secondary button with an info tip explaining the smart account prompt. It runs the same action on the sequential path.
- `explainProblem`: a declined smart account switch is a cancel; a `waitForCallsStatus` timeout is "may still land".

## Prompts per first action (measured in the hook tests, fresh account)

| Action                    | Batch path | Step by step (unchanged)   |
| ------------------------- | ---------- | -------------------------- |
| Swap from hidden balance  | 1          | 3                          |
| Swap from visible balance | 3          | 7                          |
| Limit order               | 1          | 3                          |
| Scheduled buy             | 1          | 3                          |
| Shield (ERC-20)           | 1          | 2 (3 with an old approval) |

## Removed

- The duplicated `OPERATOR_SECONDS` constants in `use-swap.ts` and `orders/lib/wallet-steps.ts` (now in `src/lib/wallet-calls.ts`).

## Verification

- Vitest: `use-wallet-batch` (capabilities, forceAtomic request, order of calls, single-call path, declined prompt and upgrade, failed status, failed receipt, timeout passthrough, simulation refusal, node without `eth_simulateV1`), each action hook in both paths, and the step by step button on each card.
- Not verified with a wallet: whether MetaMask reports `atomic` for chain `0x61`. Until it does, every action takes the unchanged sequential path.
