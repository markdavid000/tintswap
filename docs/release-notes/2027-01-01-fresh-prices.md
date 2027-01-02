---
date: 2027-01-01
branch: feat/fresh-prices
base: dev
scenario-impact: after the owner upgrades, a swap held on the wallet prompt for more than 15 seconds is refused with "Prices moved on while you were confirming. Try again." and costs its network fee; quotes are a few basis points lower on tokens with a live price
---

# Swaps, scheduled buys and limit orders use fresh, cautious prices

A swap now only fills on a price at most 15 seconds old, and each side is priced at the careful edge of the live price's confidence band, so nobody can trade against a price the market has already left behind. The swap card's quote and least-you-get already include that band. If the price goes old while you are on the wallet prompt, you see a plain message and Try again fetches a fresh price.

## Changes

- `TintPrices` 1.3.0 (ADR-2027-01-01-fresh-swap-prices): `quoteOf(token)` returns price, confidence and publish time, all in 8-decimal price units (confidence 0 and time now for fixed prices). Same freshness and 1% confidence checks as `priceOf`. No storage change. `currentPrice` stays for this release because the live 1.2.0 pools call it between the prices upgrade and the pool upgrade.
- `TintSwapPool` 1.3.0: `swapMaxAge` (starts at 15 s, owner sets 5 to 60 s with `setSwapMaxAge`, `InvalidSwapMaxAge`, `SwapMaxAgeSet`). A fresh pool sets 15 s in `initialize`; a live pool sets it in the upgrade through `initializeSwapMaxAge(uint64)` (`reinitializer(2)`, owner only). `_leg` reads `quoteOf`, refuses a price older than the limit with `StalePrice(token, updatedAt)`, and keeps bid (price − confidence) and ask (price + confidence). `_fill(from, to)` sells `from` at its bid and buys `to` at its ask. Both `_fill` calls still run on every swap, so the public trace of a buy and a sell is identical. `PriceOutOfRange` now checks price + confidence.
- Storage: `uint64 swapMaxAge` sits in the unused bytes of the first slot (after `feeBps`), so no existing field moves. Checked with OpenZeppelin's `validateUpgrade` against the exact 1.2.0 source from `dev` (passes), and the same check fails when a field is placed so that it shifts `listed`.
- `TintLimitOrders` 2.1.0: the trigger compares the hidden limit with the cautious ratio for the hidden side, `select(sellsA, limit <= bidA / askB, limit >= askA / bidB)`, the buy ratio rounded up. An order never fills worse than its limit minus the fee. It refuses to judge a price older than the pool accepts (`StalePrice`). `OrderTried` still reports the middle price.
- `TintPlans` and `PoolJobs`: unchanged. Runs and tries already push a fresh price in the same transaction before `swapEncrypted`.
- Gas: a 1 USDT to BTC swap went from 4,325,080 to 4,327,317 (about 2.2k more); no extra encrypted operations, HCU unchanged.
- Scripts: `upgrade-prices` targets 1.3.0; `upgrade-pool` refuses to run before prices are 1.3.0, upgrades both pools with `initializeSwapMaxAge(15)` and prints the limit; new `upgrade-limit-orders:bsc-testnet` refuses to run before prices and the pool are upgraded. `deploy-privacy` now expects pool 1.3.0.
- Web: `/api/prices` returns each price's confidence; the live price book keeps it; the swap card quotes with the sell token's bid and the buy token's ask (fixed-price tokens have no band). `StalePrice` maps to "Prices moved on while you were confirming. Try again." with a Try again button that starts over with a fresh price. When a swap lands reverted, whether it was sent step by step or in one wallet batch, the app replays the swap as a read to find the reason; a landed failure is now a `LandedFailedError` so a batch refused before it was sent is not replayed.
- Contract review M-3 marked fixed.

## Removed

- `TintSwapPool` no longer calls `currentPrice`; `TintLimitOrders._price` replaced by `_ratios`. `readLivePrices` replaced by `readLiveBook`.

## Verification

- Red first: a swap against a 50 second old stored price went through on the 1.2.0 contracts and is refused with `StalePrice` on 1.3.0.
- Contracts: 147 tests pass, including the 15 second edge (15 s fills, 16 s refused), confidence per leg in both directions, identical traces for a buy and a sell with a band, the swap limit's bounds, owner-only and once-only reinitializer, limit orders never filling worse than limit minus fee on either side, plans refused on an old price and running with a pushed one, and wrong-account reads refused. `coverage:check` passes; `validate-upgrades` passes; Slither 0.11.6 reports no medium or higher.
- Web: all 697 tests pass, among them the price book, snapshot, error and swap tests, including the cautious quote and the stale-price retry that asks for a fresh update.
- Not checked on BSC testnet: needs the owner's upgrades. After them: a swap from the app, a keeper run, a limit order fill, and a swap held on the prompt past 15 seconds.
