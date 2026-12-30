---
date: 2026-12-30
branch: feat/pyth-pro
base: dev
scenario-impact: none
---

# Live-priced swaps work again

Swaps with Bitcoin, Ether, BNB, gold, silver, the euro, the stocks and the other live-priced tokens failed before reaching the wallet, because the old Pyth contract on BNB testnet stopped accepting Pyth's price updates after Pyth moved to Pyth Pro on 26 August 2026. The price contract now checks Pyth Pro's signed prices instead, at the same address, and the swap pool is unchanged.

## Changes

- `TintPrices` 1.1.1: `updatePyth` sends each update to Pyth Pro's `verifyUpdate`, checks the returned signer, reads the returned feeds (price, exponent, confidence) and stores the newest price per feed. It is guarded against re-entry. `currentPrice` keeps its rules: fresh within the source's age, confidence within 1%, 8 decimals.
- The Pyth Pro address is built into the implementation (`PYTH_PRO`, set by its constructor), so `updatePyth` reads no stored data before calling Pyth; changing it is an owner upgrade. New `storedPrice(feedId)`, event `PriceStored`, errors `InvalidFeedId`, `UnreadableUpdate` and `UnknownProperty`. Pyth sources take the numeric Pyth Pro feed id.
- Token config: each live token carries its Pyth Pro id next to its Hermes id. The deploy script and the new `pnpm upgrade-prices:bsc-testnet` (owner) use them.
- `/api/prices`: a swap's request (`?ids=`) now gets its update from Pyth Pro's `latest_price` (EVM format); displayed prices still come from Hermes. The price display's own polling no longer fetches an update.
- Network config points at Pyth Pro `0xACeA761c27A909d4D3895128EBe6370FDE2dF481`.

## Removed

- The Pyth Core code path in `TintPrices` (`getUpdateFee`, `updatePriceFeeds`, `getPriceUnsafe`) and its `pyth()` getter.
- `PythMock` and the `@pythnetwork/pyth-sdk-solidity` package, with its slither remapping.
- Hermes' signed updates in `lib/pyth.server.ts`.

## Verification

- Hardhat: multi-feed storage, fee per update, bad signer, unreadable and truncated payloads, unknown property, Pyth Pro feed id rules, a Pyth contract that can't answer its fee or names no signer, and the existing freshness, confidence, exponent, older-update and upgrade tests. 68 passing; TintPrices at 99% of lines; upgrade validation passes.
- Rehearsal on a fork of BNB testnet: upgraded the deployed `TintPrices` from 1.0.0 as the owner, pointed it at Pyth Pro, re-set the 12 sources and applied a live Pyth Pro update. All 12 prices read (BTC 48,815.73, BNB 459.79, TSLA 388.23 …) and USDT's fixed price was kept. The upgrade tool's layout check against the deployed version passes.
- Vitest: `/api/prices` sends a Pyth Pro update when a swap asks, none for the display, and answers 502 when the update service fails.
- The owner ran the 1.1.0 upgrade on BNB testnet; 1.1.1 adds the re-entry guard, the signer check and the built-in Pyth Pro address that Slither asked for, and needs one more `upgrade-prices:bsc-testnet` run.
- Still to do: a USDT to BTC swap in the app with my wallet.
