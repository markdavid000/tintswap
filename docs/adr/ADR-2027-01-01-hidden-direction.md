# ADR-2027-01-01: Hide the direction of scheduled buys and the side of limit orders

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2027-01-01-hidden-direction-for-dummies.md](ADR-2027-01-01-hidden-direction-for-dummies.md)

## Context

A TintSwap swap hides both amounts and the direction: `swap` and `swapEncrypted` always move both legs of the pair, one of them a hidden zero, so a fill, a refund and either direction look the same from outside.

Scheduled buys (`TintPlans`) and limit orders (`TintLimitOrders`), approved in ADR-2026-12-30-privacy-tools and deployed on BSC testnet on 2026-12-31, hide amounts, budgets and limit prices, but leak the direction in three ways:

1. **The deposit token.** The budget arrives through `confidentialTransferAndCall` on the sell token only, so the `ConfidentialTransfer` event shows which token funded the plan or order.
2. **Stored and emitted order of the pair.** Terms store `tokenIn` and `tokenOut` and events emit `tokenOut`; orders also store and emit a plain `Side`.
3. **The payout token.** Each run pays only the bought token, and cancel returns only the sell token.

The owner asked on 2027-01-01 to hide direction like the swap. No plans or orders exist on chain yet (the contracts were deployed the day before and the screens just went live), so no user funds need migrating.

## Options considered

### Option A: keep direction public

No work. Scheduled buys and limit orders stay weaker than the swap, and the pitch has to say so.

### Option B: hide direction with a two-token deposit and a hidden direction flag

Store the pair in canonical order (`tokenA < tokenB` by address), a hidden direction `ebool sellsA`, and the hidden amounts. Fund from **both** tokens in one call (one of the two amounts a hidden zero), swap both legs on every run with `swapEncrypted`, and pay out or return both tokens (one a hidden zero). Outsiders see the same shape whichever way a plan or order trades.

### Option C: route deposits through a mixer-like shared vault

A shared vault per token would hide which user funds which plan, but adds a large new component, new trust assumptions and more FHE work. Too much for the hackathon window.

## Decision

Option B, for both contracts, deployed as fresh proxies because the storage layout and events change and there is nothing to migrate.

1. **Terms and storage (both contracts):** `tokenA`, `tokenB` sorted by address; `ebool sellsA` (true: spend A, buy B); hidden `euint64` amounts (plans: `budget`, `amountPerRun`; orders: `amount`, `limitPrice`, `filled`). No plain `tokenIn/tokenOut/side` anywhere in storage or events. Access: `FHE.allowThis` plus `FHE.allow(owner)` after every store, as today.
2. **Creating (one wallet confirmation after a one-time operator allowance on both tokens, like the swap):** new `create(terms, externalEuint64 amountA, externalEuint64 amountB, externalEbool sellsA, externalEuint64 ..., bytes proof)` that verifies every input for the caller (`FHE.fromExternal` with `msg.sender`, replacing the receiver-hook `inputFrom` path), pulls `amountA` from token A and `amountB` from token B with `confidentialTransferFrom`, and keeps only the side that matches `sellsA` as the budget: `budget = select(sellsA, arrivedA, arrivedB)`; the other side (expected zero) is returned in the same call so a wrong non-zero input can't be trapped. The web app encrypts the real amount on one side and 0 on the other.
3. **Running a plan:** `spend = min(amountPerRun, budget)`; `amountA = select(sellsA, spend, 0)`, `amountB = select(sellsA, 0, spend)`; call `swapEncrypted` with both legs. From the pool's `outA/outB`: `refund = select(sellsA, outA, outB)` goes back into the budget; `bought = select(sellsA, outB, outA)`; pay the owner **both** tokens, `payA = select(sellsA, 0, outA)` and `payB = select(sellsA, outB, 0)`, so exactly one of the two payouts is non-zero.
4. **Trying a limit order:** the public price `p` is read once for the fixed pair orientation (price of A in B). `hit = select(sellsA, ge(p, limit), le(p, limit))` computed with both comparisons encrypted, then `go = hit and not filled`, spend as above, both legs swapped and both tokens paid. The filled flag stays encrypted.
5. **Cancel:** return the rest in both tokens, one a hidden zero. Plans and orders past their end can still be closed by anyone (unchanged), money always goes to the owner.
6. **Events:** emit `planId/orderId`, owner, `tokenA`, `tokenB`, timing fields and the encrypted amounts readable only by the owner; never the direction or side.
7. **Rollout:** deploy new proxies (`deploy-privacy` with a `v2` record), point the web app, keeper and exports at them, pause the 2026-12-31 proxies and mark them retired in `deployments/bscTestnet.json`, then remove the retired addresses from the app. The keeper's interface (`run`, `tryFill`) is unchanged.
8. **Web app:** the Limit and Scheduled forms keep the same simple questions; the app encrypts 0 on the side you don't spend. Lists show the pair with "Hidden direction" until the owner reveals it. Activity entries keep the direction locally for the owner only.

## Diagram

```
create: user ──confidentialTransferFrom(A: x or 0, B: 0 or x)──► Plans/Orders  (stores A<B, ebool sellsA, hidden amounts)
run/tryFill (keeper, anyone):
  Plans/Orders ──swapEncrypted(amountA = sellsA ? spend : 0, amountB = sellsA ? 0 : spend)──► Pool
  Pool ──outA, outB──► Plans/Orders ──pay A (hidden, maybe 0) + pay B (hidden, maybe 0)──► owner
outsiders see: same two tokens, same two transfers, every time, either direction
```

## Consequences

- Better: scheduled buys and limit orders become as private as swaps; a stronger confidentiality story for the Zama judging criteria.
- Cost: roughly twice the FHE work per run and per create (two legs, selects, two payouts); slightly higher keeper fees. Must stay within FHEVM per-transaction limits (tested).
- One extra one-time operator allowance per token (the swap already asks for these).
- Removed: the receiver-hook create path (`onConfidentialTransferReceived`), plain `Side`, `tokenIn/tokenOut` terms, the 2026-12-31 proxies from the app and keeper.
- Packages: none.

## Verification

- Hardhat tests: both directions for plans and orders produce identical public traces (same events, same number and kind of transfers, same tokens in the same order); runs never spend past the budget; refunds return to the budget; cancel returns the rest; wrong-account reads of budget, direction, side, limit and filled flag are refused; a non-zero amount on the unused side is returned; FHE operation counts stay within limits.
- Slither with no medium or higher; coverage and validate-upgrades pass.
- Web tests: the form encrypts 0 on the unused side, lists show "Hidden direction", reveal shows it to the owner.
- On BSC testnet with the owner's wallet: one scheduled buy in each direction and one limit order on each side, compared on BscScan to confirm they look the same.
