# ADR-2027-01-01: One wallet confirmation per action

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2027-01-01-one-confirmation-for-dummies.md](ADR-2027-01-01-one-confirmation-for-dummies.md)

## Context

A first action asks the wallet several times, one prompt per transaction, each waiting for the last to land:

| Action (first time)                | Prompts today                                                                  | Where                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Swap from hidden balance           | `setOperator(pool)` on sell token, `setOperator(pool)` on buy token, `swap`: 3 | `use-swap.ts` (`letPoolMove` runs for both tokens)                                      |
| Swap from visible balance          | ERC-20 `approve`, `shield`, 2 × `setOperator`, `swap`, `unwrap`, finalize: 7   | `use-swap.ts` (`shieldFirst`, `unshieldAfter`)                                          |
| Limit order / scheduled buy create | 2 × `setOperator(job)`, `create`: 3                                            | `orders/lib/wallet-steps.ts` (`letJobMove`), `use-place-order.ts`, `use-create-plan.ts` |
| Shield (ERC-20)                    | `approve` (exact), `shield`: 2                                                 | `shield/hooks/use-shield.ts` via Zama SDK `shield`                                      |

The swap needs both operators because `_swap` always pulls both legs (one a hidden zero) to hide the direction. Operators are already long-lived: `OPERATOR_SECONDS` is 365 days in both `use-swap.ts` and `wallet-steps.ts`, so the extra prompts only hit the first action per token and spender. Still, a new user's first swap is three or more prompts, and each one is a chance to give up.

Facts checked on 2027-01-01:

- The repo runs `wagmi` 3.7.12 (`@wagmi/core` 3.6.10) and `viem` 2.58.15. Both already ship EIP-5792: `sendCalls`, `getCapabilities`, `waitForCallsStatus`, `useSendCalls`, `useCapabilities`, `useWaitForCallsStatus`. viem's `sendCalls` takes `forceAtomic` and `experimental_fallback`. No package is needed.
- BSC activated EIP-7702 in the Pascal hardfork (testnet February 2025, mainnet March 2025).
- MetaMask implements `wallet_sendCalls` through EIP-7702: the EOA delegates to the MetaMask smart account contract and runs the calls atomically in one transaction. `wallet_getCapabilities` reports `atomic.status` per chain as `supported` (already upgraded), `ready` (MetaMask will offer the upgrade inside the prompt) or nothing (chain not enabled, error 5710 on send). MetaMask's docs disagree on whether BNB Smart Chain testnet (chain 97, `0x61`) is enabled: the "Send batch transactions" page lists BNB mainnet and testnet, a newer MetaMask Connect page does not. It must be read from `getCapabilities` at run time, never assumed.
- In a 7702 batch, each call's `msg.sender` is the user's own address. The pool's `confidentialTransferFrom(msg.sender, ...)`, the job contracts' deposits and the operator checks see the same account as today.
- The Zama input proof is bound to `(contractAddress, userAddress)`: the pool or job contract and the user. Encryption is an off-chain step with no wallet prompt and happens before any call is built, so it fits a batch unchanged: encrypt first, then put the ciphertext handles and proof into the last call. Because `msg.sender` stays the EOA, `FHE.fromExternal` accepts the proof.

## Options considered

### Option A: keep sequential prompts

No work. First actions stay at 3 to 7 prompts.

### Option B: batch with EIP-5792 when the wallet reports atomic support, sequential otherwise

Before an action, read `getCapabilities` for chain 97. When `atomic.status` is `supported` or `ready`, send `[missing setOperator calls..., action]` (and for a visible swap `[approve, shield, setOperator..., swap]`) with `sendCalls({ forceAtomic: true })`, then `waitForCallsStatus` and read the receipt logs as today. Otherwise run today's code path unchanged. One prompt where supported; no regression elsewhere.

### Option C: viem `experimental_fallback`

Let viem fall back to one `eth_sendTransaction` per call. It does not simulate each step or wait for one to land before the next, and it hides which path ran from `useAction`, so the step labels would be wrong. Rejected in favour of our own explicit fallback.

### Option D: per-action operator (grant, act, revoke in one batch)

Tighter approval: the pool or job is an operator only inside the batch. Costs two extra calls and their fees on every action forever, gives nothing on wallets without batching (it would triple their prompts), and the pool and jobs already only pull from `msg.sender`. Rejected; keep the 365-day operator.

### Option E: ERC-4337 smart accounts or a relayed permit

A new account address, a bundler or paymaster service, and the Zama proof bound to a different address. Out of scope and not free-tier friendly.

## Decision

Option B, with the long-lived operator kept.

- A shared hook `src/hooks/use-wallet-batch.ts` reads `useCapabilities` for `appChain.id` and exposes `canBatch` (`atomic.status` is `supported` or `ready`) and `sendBatch(calls, report)`, which calls `sendCalls({ calls, forceAtomic: true })`, reports `confirming` then `sending`, waits with `waitForCallsStatus` and returns the receipts. A failed status throws with the batch id.
- `use-swap.ts`, `use-place-order.ts`, `use-create-plan.ts` and `use-shield.ts` build their calls as data first (operators that `isOperator` says are missing, then the action). With `canBatch` they call `sendBatch`; otherwise they run today's sequential steps. `letPoolMove` and `letJobMove` become "which operator calls are missing" plus the existing sequential sender.
- Visible-balance swaps and shields build `approve` and `shield` calls directly from the wrapper ABI in a batch, instead of the Zama SDK's `shield()` which sends its own transactions. The SDK path stays for the sequential fallback.
- The receive side of a visible swap (`unwrap`, then finalize after the public reveal) cannot join the batch: finalize needs the reveal of the unwrap result, which only exists after the unwrap lands. A visible swap drops from 7 prompts to 3.
- Per-call `simulateContract` cannot run on a batch whose later calls depend on earlier ones. Simulate the whole batch with viem `simulateCalls` (`eth_simulateV1`) when the RPC answers it, otherwise rely on the wallet's own preview; the sequential path keeps its simulations.
- The fresh Pyth update is fetched last, immediately before the prompt, as today.

## Diagram

```
encrypt (Zama SDK, no prompt) ──┐
isOperator reads ───────────────┼─> calls = [setOperator?, setOperator?, action(handles, proof, updates)]
freshUpdates (/api/prices) ─────┘                       │
                                          getCapabilities(97).atomic
                              supported/ready │                     │ none
                                              v                     v
                         sendCalls(forceAtomic) ─ 1 prompt    today's path: one prompt per call
                         7702: EOA runs calls in 1 tx         simulate, write, wait, next
                                              │                     │
                                              └──> receipt logs ──> activity, balances
```

## Consequences

- One prompt for a first swap, order, plan or shield on wallets that report atomic batching; unchanged everywhere else.
- MetaMask may ask once to switch the account to a smart account (7702 delegation to MetaMask's contract). Some users will decline. A declined upgrade looks like any other rejected prompt and the wallet keeps reporting `ready`, so the app treats it as a normal cancel and offers "confirm step by step", a secondary action that forces the sequential path for that attempt.
- A delegated EOA behaves like a smart account for other dapps. That is MetaMask's choice and the user's, not ours, but the copy must say what the prompt means.
- Two code paths per action to test. The sequential path is today's code, so the new surface is the batch builder and `use-wallet-batch`.
- No contract change, no storage change, no upgrade.
- Packages added or removed: none.

## Verification

- Vitest browser tests for `use-wallet-batch` and each action hook: `canBatch` true sends one `sendCalls` with the missing operators plus the action and `forceAtomic: true`; `canBatch` false runs the sequential steps as today; operators already set are left out; failed batch status, rejected prompt and unsupported chain each show the error state.
- Manual on BSC testnet with MetaMask: read `wallet_getCapabilities` for `0x61` and record the answer in the PR. If atomic batching is reported, a fresh account does a hidden swap, a visible swap, a limit order, a scheduled buy and a shield, counting prompts (expected 1, 3, 1, 1, 1). If chain 97 is not enabled, record that, confirm the sequential path still works, and keep the batch path behind the capability check until MetaMask enables it.
- Confirm on BscScan that the batched swap's `ConfidentialTransfer` events still show both legs, so direction stays hidden.
