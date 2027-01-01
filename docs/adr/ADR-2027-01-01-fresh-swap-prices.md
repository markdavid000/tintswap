# ADR-2027-01-01: Fresher prices for swaps

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2027-01-01-fresh-swap-prices-for-dummies.md](ADR-2027-01-01-fresh-swap-prices-for-dummies.md)

## Context

The contract review ([2027-01-01-contract-review.md](../security/2027-01-01-contract-review.md), finding M-3, accepted for testnet, mainnet item) says:

- `TintSwapPool._leg` prices each leg with `TintPrices.currentPrice`, which accepts a stored Pyth Pro price up to the token's `maxAge` old (`PYTH_MAX_AGE` is 60 s; `MAX_PRICE_AGE` allows 120 s).
- `swap` and `swapEncrypted` take `priceUpdates`, but pushing one is optional, and the swapper chooses which validly signed update to push. `_store` only keeps an update newer than the stored one, so the swapper can still pick any fresh update inside the window, or none.
- The only buffer is the fee (`feeBps`, at most 1%). When the market moves more than that inside the window, a trader can buy from the reserve at the old price.

How prices arrive today:

- **Web swap** (`use-swap.ts`): fetches a signed update from `/api/prices` (`freshUpdates`) after encryption and operator steps, immediately before simulating and sending `swap`. The update's age at inclusion is mostly the time the user spends on the wallet prompt.
- **Jobs** (`TintPlans.run`, `TintLimitOrders.tryFill`): `PoolJobs.refreshPrices` pushes the caller's updates through `TintPrices.updatePyth`, then `PoolJobs.swapSide` calls `pool.swapEncrypted(request, new bytes[](0))`. The pool never sees the update, only the stored result. The keeper (`scripts/keeper-run.ts`) fetches one update right before each job. `run` and `tryFill` are open to anyone, so the same stale-price choice exists there.
- **Limit orders** check the trigger with `_price(prices, tokenA, tokenB)`, the mid ratio, then fill through the pool with `minOut` zero.

Facts for the design:

- Each swap runs both legs: `_settle` calls `_fill(a, b)` and `_fill(b, a)`, one of them on a hidden zero. In `_fill(from, to)` the "from" token is always the one being sold and the "to" token always the one being bought, whichever is the real direction. Any public price adjustment applied per `_fill` call therefore reveals nothing.
- `TintPrices` already stores `confidence` per feed (and rejects a price whose confidence is above 1% of the price). `ITintPrices` exposes only `priceOf` and `currentPrice`.
- Both contracts are UUPS with ERC-7201 storage, live on BSC testnet as `TintPrices` 1.2.0 and `TintSwapPool` 1.2.0.

## Options considered

Each is judged on hidden direction, the keeper and jobs, the web UX, gas and upgrade safety.

### Option A: require an update inside the swap call

Revert unless `priceUpdates` is non-empty and its publish time is within N seconds. Direction: unaffected. Jobs: break, because `swapSide` passes an empty array after refreshing; every job contract would need to forward the update bytes and the fee into the pool. It also does not stop the choice of update, only shortens it. Rejected in favour of B, which gets the same effect without touching the jobs.

### Option B: a swap-only freshness limit on the stored price

Add `swapMaxAge` to the pool. In `_leg`, read `(price, updatedAt) = prices.priceOf(token)` and revert `StalePrice(token, updatedAt)` when `block.timestamp - updatedAt > swapMaxAge`. Fixed-price sources return `block.timestamp`, so stablecoins pass. Whether the update came in this call (web), earlier in the same transaction (jobs) or from someone else a block ago, the price used is at most N seconds old. Direction: checks public data only. Jobs: work unchanged, they already refresh in the same transaction. UX: the update must land within N seconds of its publish time; a slow wallet prompt means a revert. Gas: one extra external view call per leg (same cost as `currentPrice`, which it replaces). Storage: one appended `uint64` in `TintSwapPoolStorage`.

### Option C: widen each leg by the published confidence

Add `TintPrices.quoteOf(token) returns (uint64 price, uint64 confidence, uint64 updatedAt)`, both values normalised to 8 decimals (`confidence` 0 for fixed sources). In `_fill(from, to)`, price the sold token at `from.price - from.conf` and the bought token at `to.price + to.conf`. Because both `_fill` calls always run, each token's bid and ask are both used on every swap whatever the direction, so nothing leaks. The trader always gets the conservative side of Pyth's uncertainty band, which is exactly the move a stale-but-valid price can hide. Cost to honest traders: the confidence, typically a few basis points on liquid feeds (capped at 1% by the existing check). Gas: plaintext arithmetic only; the FHE work is unchanged because prices are clear scalars. Storage: none in `TintPrices`; two more fields in the pool's in-memory `Leg`.

### Option D: best bid and best ask from Pyth Pro

Request Pyth Pro's bid and ask properties and price each leg with them. Best quality, same direction argument as C, but `_readFeed` rejects unknown properties, so it needs a parser change, a new storage layout for `StoredPrice` (append-only, still safe) and new property sets in `/api/prices` and the keeper. Larger change for a small gain over C; keep as a mainnet follow-up.

### Option E: a dynamic spread set by the owner

Add a public spread in basis points on top of the fee, raised in volatile markets. Direction-safe, but it is a manual knob that lags the market and charges everyone for the worst case. C gives a market-driven spread for free. Rejected.

## Decision

B and C together, in one upgrade of both contracts.

1. `TintPrices` 1.3.0 adds `quoteOf(token)` (price, confidence and publish time, normalised). No storage change.
2. `TintSwapPool` 1.3.0 appends `uint64 swapMaxAge` to `TintSwapPoolStorage`, set through `setSwapMaxAge` (owner, bounded 5 to 60 seconds, `InvalidSwapMaxAge`, emits `SwapMaxAgeSet`) and by `upgradeToAndCall` with a `reinitializer(2)` that sets it. `_leg` calls `quoteOf`, reverts `StalePrice(token, updatedAt)` past `swapMaxAge`, and stores price and confidence. `_fill` uses `from.price - from.conf` and `to.price + to.conf`; a confidence larger than the price cannot happen because `TintPrices` already caps it at 1%.
3. Start at `swapMaxAge` 15 seconds on testnet. Measure how long real users take on the prompt, then set 10 seconds or less before mainnet. One confirmation per action ([ADR-2027-01-01-one-confirmation](ADR-2027-01-01-one-confirmation.md)) shortens that time.
4. `TintLimitOrders` 1.3.0 checks the trigger against the conservative ratio for the hidden side: `FHE.select(order.sellsA, FHE.le(limit, bidA / askB), FHE.ge(limit, askA / bidB))`. Both ratios are public and the choice is encrypted, so the side stays hidden, and an order never fills worse than its limit minus the fee. `TintPlans` needs no change.
5. Web: `freshUpdates` stays last before the prompt. The simulation already catches `StalePrice` before the prompt; `swapCopy` gets a plain message ("Prices moved on while you were confirming. Try again.") for the revert after it.

## Diagram

```
/api/prices or keeper ──signed update──> swap(..., updates)      run / tryFill(..., updates)
                                              │                          │ refreshPrices
                                              v                          v
                                    TintPrices.updatePyth ──> stored {price, conf, publishTime}
                                                                         │
TintSwapPool._leg(token) ── quoteOf ─────────────────────────────────────┘
   age > swapMaxAge ? revert StalePrice
   _fill(A→B): sell A at priceA − confA, buy B at priceB + confB
   _fill(B→A): sell B at priceB − confB, buy A at priceA + confA
   both always run, one on a hidden zero: direction stays hidden
```

## Consequences

- The window to trade against an old price drops from 60 s (120 s max) to `swapMaxAge`, and moves inside Pyth's confidence band are charged to the trader, not the reserve.
- Honest traders pay the confidence on each side, usually a few basis points. Quotes in the app must show it: the swap card's expected output and minimum use the same bid and ask, read from `quoteOf`.
- A swap whose update is older than `swapMaxAge` at inclusion reverts and costs its network fee. More likely on a slow prompt or a congested block.
- Keeper: unchanged code; if a job's block lands late its run reverts and is retried on the next cycle.
- Upgrades: `TintPrices`, `TintSwapPool` and `TintLimitOrders` to 1.3.0. Storage is append-only (checked by `validate-upgrades`). The owner runs the upgrade scripts; the pool upgrade must follow the prices upgrade because it calls `quoteOf`.
- `ITintPrices` gains `quoteOf`; the generated ABIs in `@tintswap/contracts` change, and `priceOf` stays for the app's reads. `PYTH_MAX_AGE` stays 60 s for display and limit-order triggers.
- Packages added or removed: none.

## Verification

- Hardhat, red first: a test that swaps against a 50 s old stored price and profits today fails after the change with `StalePrice`; a swap with a fresh update passes.
- Tests for `setSwapMaxAge` bounds and event, the reinitializer, `quoteOf` for Pyth and fixed sources, and that a swap in each direction is priced at bid and ask.
- A test that the `ConfidentialTransfer` events and calldata shape of a buy and a sell are identical, so direction stays hidden.
- Limit orders: a test that an order at exactly the mid price does not fill when the confidence makes the conservative price worse.
- `validate-upgrades` passes for all three contracts; gas of `swap` measured before and after (expected within a few thousand gas).
- Manual on BSC testnet after the owner upgrades: a swap from the app, a keeper run and a limit order fill all succeed; a swap held on the prompt past 15 seconds reverts with the plain message.
