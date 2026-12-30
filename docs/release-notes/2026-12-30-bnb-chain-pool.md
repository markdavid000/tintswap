---
date: 2026-12-31
branch: feat/bnb-chain-pool
base: dev
scenario-impact: new feature; nothing changes on screen until the owner deploys the BNB Chain tokens and pool
---

# BNB Chain's official test tokens: hidden, sendable and swappable in their own pool

BNB Chain's seven official BSC testnet tokens (USDT, USDC, BTCB, ETH, DAI, BUSD, XRP) get hidden versions and a swap pool of their own. People who already hold them can shield, send, swap and unshield them on TintSwap. Built from the accepted records `ADR-2026-12-29-official-test-tokens` and `ADR-2026-12-30-bnb-chain-pool`.

## Changes

- Contracts config: `OFFICIAL_TOKENS` with each token's fixed address, the names `Confidential BNB Chain USDT` / `cUSDT` and so on, and a price source: Pyth Pro feeds 8 (USDT), 7 (USDC), 1 (BTC for BTCB), 2 (ETH), 202 (DAI), 14 (XRP), and a fixed $1 for BUSD. Symbols and 18 decimals were read on chain on 2026-12-31.
- `deploy.ts` calls the new `deployOfficial` step: one `ConfidentialToken` wrapper per official token (checking the token's decimals first), a second `TintSwapPool` proxy recorded as `bnbPool` that shares `TintPrices`, the price sources, and `bnbPool.listToken` for the seven wrappers only. Resumable like the rest (`price:BSC_*`, `bnbPool:BSC_*`). Locally it deploys stand-in tokens (`MockOfficialToken`).
- `seed.ts` with `SEED_OFFICIAL=1` wraps every whole official token the owner wallet holds into `bnbPool`. Repeatable whenever the owner tops up from the BNB Chain faucet.
- No Solidity changes to any deployed contract: the BNB Chain pool is the same `TintSwapPool` implementation.
- Exports: `OFFICIAL_TOKENS` and `bscTestnetDeployment.bnbPool` (`null` until deployed). The token list adds the official tokens with a `bnbchain` tag and the pool address.
- Web: official tokens appear once their wrappers are in the deployment record, named "BNB Chain USDT" and so on with a BNB Chain badge on the logo. The token picker has two sections, "TintSwap tokens" and "BNB Chain tokens"; in the swap picker the group of the token already chosen locks the other side, with "Swaps with BNB Chain tokens only" (or "…TintSwap tokens only"). The swap hook routes to the pool of the pair and refuses a mixed pair before the wallet is asked. Each official token has a per swap limit (`maxSwap`) and the card shows "Up to 20 BNB Chain USDT per swap". A swap the pool could not fill shows the came back message. Selling a BNB Chain token offers "Swap from: Hidden balance / Visible balance"; the visible path shields, swaps and unshields what arrived in one action, and says the amounts show on the way in and out.
- Shield and Send list both groups; a wallet with none of an official token is sent to the BNB Chain faucet. The developers page lists the BNB Chain pool and a "BNB Chain test tokens" table.

## Removed

- Nothing.

## Verification

- Hardhat: 121 tests pass, including the deploy step (two pools sharing prices, only official wrappers listed, BUSD fixed price, nothing done twice, wrong decimals refused), shield, hidden send and unshield of an official-style token, a cross pool pair reverting `TokenNotListed` in both pools, a filled swap, an over-reserve swap returning everything, seeding, and wrong-account reads. `coverage:check`, `validate-upgrades` and Slither (no medium or higher) pass.
- `pnpm preflight` passes.
- Not done: deploying, seeding and a real wallet run on BSC testnet; the owner runs those.
