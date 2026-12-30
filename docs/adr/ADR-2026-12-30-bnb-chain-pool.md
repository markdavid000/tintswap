# ADR-2026-12-30: A separate swap pool for BNB Chain's official test tokens

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-30
- **Companion:** [ADR-2026-12-30-bnb-chain-pool-for-dummies.md](ADR-2026-12-30-bnb-chain-pool-for-dummies.md)
- **Amends:** [ADR-2026-12-29-official-test-tokens.md](ADR-2026-12-29-official-test-tokens.md). It replaces two points of that decision: "official tokens are never listed" and "the swap picker shows only swappable tokens". The wrappers, names, shield, send and faucet link stand as decided.

## Context

- The accepted official-test-tokens decision gives BNB Chain's 7 official test tokens (USDT, USDC, BTCB, ETH, DAI, BUSD, XRP) hidden versions (`cUSDT`…), for shield, unshield and send. It rejected swapping because we can't mint them, so a pool could hold only small amounts.
- Swapping them is a stronger product: people swap the BNB Chain assets they already hold, hidden, instead of only tokens we created.
- `TintSwapPool` already supports this without code changes:
  - `listToken` accepts any 6-decimal ERC-7984 token, and every wrapper of an 18-decimal token has 6 decimals.
  - `swap` reverts `TokenNotListed` unless both tokens are listed in that pool.
  - `_fill` pays only when the quote fits the pool's reserve and the user's minimum. Otherwise the user gets their tokens back in the same transaction.
  - Prices come from `TintPrices`, per whole token at 8 decimals. Pyth has feeds for USDT, USDC, BTC, ETH, XRP and DAI. DAI is `0xb0948a5e5313200c632b51bb5ca32f6de0d36e9950a942d19751e833f70dabfd`, checked on Hermes on 2026-12-30. BUSD has no Pyth feed.
- The danger: our faucet hands out tUSDT, tBTC and the rest free and without limit. In the same pool as official tokens, anyone could claim free tokens and swap them for official ones until those ran out.
- BSC testnet has no official confidential versions of these tokens; we create them per the accepted decision.

## Options considered

### Option A: list official wrappers in the existing pool

One pool, no deploy. But free faucet tokens could drain every official reserve within hours. Rejected.

### Option B: a second `TintSwapPool` proxy for official tokens only

The same implementation, deployed as a second UUPS proxy that shares `TintPrices`. It lists only the 7 official wrappers, so the contract itself keeps the groups apart. Reserves come from our seeding and from swaps flowing both ways. No Solidity changes.

### Option C: one pool with per-pair or one-way rules

For example, official → TintSwap tokens always allowed, never the reverse. This needs new storage and swap logic in an audited-by-tests contract two weeks before the deadline. Rejected for now.

## Decision

Option B.

- **Contracts:**
  - `deploy.ts` gains a resumable `bnbPool` step: `deployProxy(TintSwapPool, [owner, prices, POOL_FEE_BPS])`, recorded as `bnbPool` in `deployments/bscTestnet.json`.
  - For each official token it sets a price source (Pyth for USDT, USDC, BTCB on the BTC feed, ETH, XRP and DAI; fixed $1 for BUSD) and calls `bnbPool.listToken(wrapper)`.
  - The owner runs it with the owner network.
  - `validate-upgrades` covers it with no change, since it is the same implementation.
- **Seeding:** `seed.ts` gains `SEED_OFFICIAL=1`. It wraps the official tokens the owner wallet holds and sends them to `bnbPool`. The owner tops it up from the official faucet when they choose. There is no automatic top-up, because we can't mint these tokens.
- **Web:**
  - One swap screen. The token picker has two sections, "TintSwap tokens" and "BNB Chain tokens". Official tokens show as "BNB Chain USDT" and so on, with a BNB Chain badge on the logo.
  - The first token picked sets the group. In the other picker, tokens of the other group are disabled with "Swaps with BNB Chain tokens only" (or "…TintSwap tokens only").
  - The swap hook picks the pool from the group. `config/tokens.ts` replaces `swappable: boolean` with `pool: "tintswap" | "bnb-chain"`.
  - Each official token has a per-swap limit in `config/tokens.ts` (`maxSwap`, base units, `bigint`). The swap card blocks amounts above it with "Up to 20 BNB Chain USDT per swap" and so on. It is set from what we seed and enforced only in the app; a larger swap sent another way just comes back unfilled.
  - An unfilled swap (the amount returned) shows "The pool couldn't fill this swap, so your tokens came back. Try a smaller amount." It must not look like a success.
  - A visible official token is swapped through one flow: shield, swap, unshield. The screen says that its amounts show on the way in and out.
- **Docs:** the developers page and token list show `bnbPool`'s address; the pitch brief gains the BNB Chain pool.

## Diagram

```
                       one swap screen
                             │ picks tokens
         ┌───────────────────┴────────────────────┐
  TintSwap tokens                          BNB Chain tokens
  (ctUSDT, ctBTC, ctXAU…)                  (cUSDT, cBTCB, cETH…)
         │                                        │
   TintSwapPool  ◄── same code ──►  TintSwapPool (bnbPool)
   reserves: minted, auto top-up     reserves: owner seed + swaps both ways
         └──────────── shared TintPrices (Pyth) ──┘
   a swap across groups reverts TokenNotListed in either pool
```

## Consequences

- Better:
  - Real BNB Chain test assets, swapped with hidden amounts, limit and direction.
  - Free faucet tokens can't touch official reserves; the contract enforces it, not only the app.
- Costs:
  - One more proxy deploy, 7 price sources and 7 listings: roughly 0.03 test BNB.
  - Small capacity. Large swaps come back unfilled, so the app caps them per token.
  - Reserves are encrypted, so the app can't show live capacity; the cap is our estimate.
- Owner work: seeding from the official faucet stays manual. We won't farm it with many wallets.
- No packages added or removed. No contract storage or interface changes.

## Verification

- Hardhat:
  - deploy two pools sharing prices;
  - list a test token in one and an official-style wrapper in the other;
  - prove a cross-pool pair reverts `TokenNotListed`;
  - a swap within the official pool fills;
  - one larger than its reserve returns the full amount to the sender;
  - the wrong account can't read the swapped balances.
- Hardhat: `deploy.ts` locally creates `bnbPool`, sets the BUSD fixed price, and lists only official wrappers.
- Vitest:
  - picker sections and group lock;
  - the hook routes to the right pool;
  - `maxSwap` blocks larger amounts;
  - an unfilled swap shows the came-back message.
- On BSC testnet, with the owner wallet:
  - seed official USDT and BTCB;
  - swap 5 BNB Chain USDT to BTCB and reveal the new balance;
  - try a swap above the reserve and confirm the USDT came back.
