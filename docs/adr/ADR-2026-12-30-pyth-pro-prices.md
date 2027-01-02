# ADR-2026-12-30: Read live prices from Pyth Pro on BNB testnet

- **Status:** Superseded by [ADR-2027-01-02-signed-prices](ADR-2027-01-02-signed-prices.md)
- **Approved by:** markdavid000, 2026-12-30
- **Companion:** [ADR-2026-12-30-pyth-pro-prices-for-dummies.md](ADR-2026-12-30-pyth-pro-prices-for-dummies.md)

## Context

- Every swap with a live-priced token (BTC, ETH, BNB, SOL, XRP, DOGE, gold, silver, euro, TSLA, VOO, QQQ, and later DAI and BTCB) reverts in the pool's dry run with `0x2acbe915`, which is Pyth's `InvalidWormholeVaa()`. Swaps between the two fixed $1 tokens (USDT, USDC) work, because they attach no price update.
- Cause, checked on chain on 2026-12-30: `TintPrices` points at Pyth Core `0x5744Cbf430D99456a0A8771208b674F27f8EF0Fb` on BNB testnet. Pyth upgraded its Core contracts on 26 August 2026 to the Pyth Pro backend, and Hermes now serves updates signed for that backend (guardian set 1, 3 signatures). The old BNB testnet Core contract was not upgraded, so it rejects them. A fresh BTC update from `hermes.pyth.network` with our key fails `updatePriceFeeds` there; `hermes-beta` refuses our key (403).
- Pyth's contract list now gives BNB Smart Chain Testnet no Core contract at all, only **Pyth Pro** at `0xACeA761c27A909d4D3895128EBe6370FDE2dF481`. On chain it answers `verification_fee() = 0`.
- Pyth Pro verifies a signed update and returns its payload (`verifyUpdate(bytes) payable returns (bytes payload, address signer)`); it stores no price. Feeds have numeric ids. Every feed we need is `stable` on Pro: BTC 1, ETH 2, SOL 6, DOGE 13, XRP 14, BNB 15, DAI 202, EUR 327, XAG 345, XAU 346, QQQ 1363, TSLA 1435, VOO 1472. Updates come from `POST https://pyth-lazer.dourolabs.app/v1/latest_price` with our existing server-side key, `formats: ["evm"]`.
- Pyth rotates the key that signs Pro updates on 7 January 2027, before the hackathon deadline (15 January). Pyth's Pro contract holds the trusted signers, so the rotation is Pyth's to apply there; our contract only calls `verifyUpdate`. To confirm during the build from Pyth's rotation notice.
- The pool talks to prices through `ITintPrices`: `pythUpdateFee(bytes[])`, `updatePyth(bytes[])` (payable) and `currentPrice(token)`. Both are UUPS proxies owned by the owner wallet.

## Options considered

### Option A: Upgrade TintPrices to verify Pyth Pro updates (recommended)

New `TintPrices` implementation, upgraded in place at the same address:

- `updatePyth(bytes[] updates)` is guarded against re-entry, sends every update to Pyth Pro's `verifyUpdate` and checks the returned signer first, then reads the verified payload (magic `0x93c7d375`, timestamp in microseconds, channel, then per feed: id, price `0`, exponent `4`, confidence `5`), checked byte for byte against a real BNB testnet update, and stores each feed's latest price and time in TintPrices' own storage when newer than what it holds.
- `currentPrice(token)` reads that stored price, with the same checks as today: positive, no older than the source's `maxAge`, confidence within 1%, normalised to 8 decimals.
- `pythUpdateFee(updates)` returns `verification_fee() × updates.length` (0 today).
- A Pyth source keeps using `Source.pythId`, now holding the numeric Pro feed id. The Pro contract's address is an immutable of the implementation (`PYTH_PRO`, a constructor argument), so `updatePyth` reads no storage before calling it; moving to another Pyth contract is an owner upgrade. The owner re-sets the 12 live sources with their Pro ids, using `pnpm upgrade-prices:bsc-testnet`. Fixed sources are untouched.
- Storage: the existing `pyth` slot is kept as an unused `address` for the layout, and the ERC-7201 struct gains `mapping(uint32 => StoredPrice)`; the upgrade plugin checks the layout against the deployed version. Version becomes 1.1.1.
- The pool does not change: same interface, same calls, same order.
- Web: `/api/prices` fetches the swap's update from Pyth Pro's `latest_price` (EVM format) instead of Hermes. Displayed prices and the chart keep their current sources.

Costs: one contract upgrade, new tests with a Pro mock, one owner upgrade run. Gives: live prices that verify on chain, from the only Pyth contract BNB testnet supports.

### Option B: Owner-pushed prices

A keeper wallet writes prices into TintPrices on a timer. No Pyth verification on chain: a trusted party sets every price. Weaker for a confidential-finance product judged on soundness, and a keeper to run and fund.

### Option C: Wait for Pyth to support Core on BNB testnet again

Nothing to build, but no date, and every live-priced swap stays broken through the deadline.

## Decision

Option A. Upgrade `TintPrices` to verify Pyth Pro updates and keep its interface, so the pool and its deployed address stay as they are.

## Diagram

```
Browser (swap)                  Next.js /api/prices                Pyth Pro API
  │  ids of the two tokens  ───────►  POST /v1/latest_price  ───────►  signed EVM update
  │◄──────────────── update bytes ◄────────────────────────────────┘
  │
  └─► TintSwapPool.swap(request, proof, [update])
          │ pythUpdateFee → TintPrices → PythPro.verification_fee
          │ updatePyth{fee}([update]) → TintPrices
          │        └─► PythPro.verifyUpdate(update) → payload
          │            reads each feed → TintPrices stores price + time per feed
          └─ currentPrice(tokenA), currentPrice(tokenB) → stored, fresh, normalised
```

## Consequences

- Live-priced swaps work again on BNB testnet, still verified on chain from Pyth.
- TintPrices now keeps its own copy of each verified price. A price is only as fresh as the last swap's update, which every swap attaches anyway.
- No new package: Pyth's Solidity Pro library ships only through Foundry, so TintPrices reads the short payload itself (about 50 lines). The Core SDK (`@pythnetwork/pyth-sdk-solidity`) is removed with the Core code path, together with `PythMock` in tests, replaced by `PythProMock`.
- Removed: `TintPrices`' Core calls (`getUpdateFee`, `updatePriceFeeds`, `getPriceUnsafe`), the `pyth()` getter is replaced by `PYTH_PRO()`, and `storedPrice(feedId)` is added, the Hermes update call in `lib/pyth.server.ts` (Hermes stays only for displayed prices, until those also move).
- Web config gains each token's numeric Pro id next to its Hermes id.
- Operations: the owner runs the upgrade and source re-set (a script, as with the faucet upgrade). The deployment record and token list are regenerated.
- Risk: the 7 January 2027 signing key rotation. Checked during the build; if integrators must act, the record is amended before the rotation.

## Verification

- Hardhat: a Pro mock that signs payloads; tests for storing, freshness, confidence, exponent normalisation, older-update ignored, wrong fee, unknown feed, unverifiable update, owner-only setters, and the upgrade from 1.0.0 keeping existing sources and fixed prices. Coverage and upgrade-safety validation pass.
- Before the upgrade: a fork or dry run of `updatePyth` against BNB testnet's Pro contract with a real `latest_price` update.
- After the upgrade: a USDT → BTC swap in the app with my wallet, checked on BscScan.
