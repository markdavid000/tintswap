---
date: 2027-01-01
branch: chore/deploy-bnb-pool
base: dev
scenario-impact: none
---

# BNB Chain pool live, contract review fixes applied, hidden-direction jobs deployed

## Changes

- BNB Chain pool `0x474826bE8a2E938d2c3d8F204d351C1c0B0945Ec` deployed with hidden versions of the official test tokens and seeded by the owner with 10 USDT, 10 USDC, 0.1 BTCB, 0.1 ETH and 10 DAI. BUSD and XRP have no supply (the official faucet doesn't give them) and stay hidden in the app.
- TintPrices upgraded to 1.2.0 (refuses incomplete price updates, the critical fix from the contract review); both pools upgraded to 1.2.0. `upgrade-pool` now also upgrades the BNB Chain pool.
- The upgrade record gains the TintPrices 1.1.1 implementation left out by the Pyth Pro rollout, and drops a deployment the network never mined.
- Scheduled buys and limit orders that hide their direction deployed as fresh proxies: TintPlans 2.0.0 `0x0FF050c2d9f686C2b88F7ED80F4BcDd841CE100b`, TintLimitOrders 2.0.0 `0xb24369F09d8D41346aF582174b228d45f9Fdc1E6`. The 2026-12-31 proxies are paused and recorded as retired.
- `apps/web/public/tokenlist.json` published with 42 entries.
- Prices ask Pyth Pro for each feed once. BNB Chain BTCB shares BTC's feed, so once BTCB was recorded every update asked for BTC or BTCB sent feed id 1 twice; the price route, the Pro feed list and the known price ids now drop repeats.
- Web tests that read the live deployment record now pin the state they test (BNB Chain pool deployed or not) instead of depending on what the record says.

## Verification

- On chain: prices, pool and BNB Chain pool report 1.2.0; new plans and limit orders report 2.0.0, owned by the owner wallet and not paused; the retired proxies report paused.
