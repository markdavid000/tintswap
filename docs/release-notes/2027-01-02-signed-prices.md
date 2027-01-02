---
date: 2027-01-02
branch: feat/signed-prices
base: dev
scenario-impact: updated
---

# Prices come back: Chainlink prices, signed by TintSwap and checked on chain

Pyth stopped answering the free key on 2027-01-02, so no price showed and every swap, scheduled buy and limit order failed. The app now reads Chainlink's price feeds on BNB Smart Chain main network through free public nodes, the server signs a fresh batch for each trade, and the price contract checks the signature, the age and the size of the move before using it. Nothing costs money.

## Changes

- `TintPrices` 1.4.0: new `Signed` source kind, `setSignedSource` (per-feed spread, move cap and source age), `setPriceSigner`, `updatePrices`; EIP-712 batches `TINT ‖ abi.encode(publishTime, entries, signature)`; errors `BadPriceSigner`, `FuturePrice`, `StaleSource`, `PriceMoveTooLarge`, `InvalidFeedPrice`, `InvalidFeedId`, `InvalidSpread`, `InvalidMaxMove`, `InvalidSourceAge`. `updatePyth` and `pythUpdateFee` keep their names so the 1.3.0 pools work unchanged; the fee is now 0. Append-only storage, `pythId` renamed to `feedId` with an OpenZeppelin rename annotation (allowed in `comments:check`).
- `TintPlans` 2.1.0 and `TintLimitOrders` 2.2.0: refresh prices with `updatePrices` whenever a run or fill carries updates (the old path skipped them when the fee was 0).
- `/api/prices`: reads every Chainlink feed in one multicall over five free BNB Smart Chain nodes with automatic fallback, reuses the read for 2 seconds, drops non-positive, future and stale rounds, marks closed markets (NYSE hours and holidays, the forex and metals week), signs batches with `PRICE_SIGNER_PRIVATE_KEY` and limits each visitor to 120 requests a minute. Responses are keyed by feed id.
- The swap button says "trades again when its market opens" only when the server says the market is closed, and "has no live price right now" otherwise.
- Swaps, scheduled buys and limit orders send no price fee any more.
- Keeper: asks the app's `/api/prices` for signed batches (`TINTSWAP_APP_URL`), also for BNB Chain tokens.
- Scripts: `upgrade-prices` (with `PRICE_SIGNER_ADDRESS`, `DRY_RUN=1`), new `use-signed-prices` (`DRY_RUN=1`), new `upgrade-plans`, `upgrade-limit-orders` to 2.2.0, `wallet:price-signer`.
- Token table: every live token names its Chainlink feed, pair, spread, move cap, source age and market. The S&P 500 fund follows SPY / USD (the developers page says so); BTCB follows BTC / USD; BUSD and the test USDT and USDC stay at $1.

## Removed

- `pyth.server.ts` and its tests, `lib/price.ts`, the Pyth Pro parser, `IPythPro.sol`, `PythProMock.sol`, `scripts/pyth-pro.ts`, `config/keeper.ts`, `setPythSource`, `pythPriceIds`, the `pyth` price kind, `HERMES_URL`, `PYTH_PRO_URL`, the `PYTH_API_KEY` keeper secret and the pool's `pyth` network entry.
- `PYTH_API_KEY` stays only for the price chart history (`/api/history`), which still reads Pyth and is out of this change.

## Verification

- Hardhat: 155 passing; `TintPrices` 100% of lines. New tests for the signer, another chain or contract, tampered batches, future and stale rounds, unknown feeds, non-positive prices, the move cap and its 10-minute window, replayed batches, repeated feeds, every setting bound and event, the signer swap, the once-only reinitializer in `upgradeToAndCall`, the migration plan and the token table. Pool, plan and limit-order amounts were recomputed for the 1 basis point test spread; buy and sell traces stay identical.
- Storage: `validate-upgrades` passes, and a one-off `validateUpgrade` against the 1.3.0 source passed (and failed as expected without the rename annotation).
- Vitest: market hours (weekends, holidays with weekend moves, daylight saving), Chainlink reads (decode, per-feed failure, fallback to the next node, all nodes down), price filtering, signatures recovered to the signer only for chain 97 and the deployed contract, 2-second reuse, missing key (502 for updates, display still works, key never logged or returned), rate limit, closed markets in the swap card, hooks sending no fee.
