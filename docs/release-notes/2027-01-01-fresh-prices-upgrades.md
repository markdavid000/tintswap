---
date: 2027-01-01
branch: chore/fresh-prices-upgrades
base: dev
scenario-impact: none
---

# Fresher swap prices are live on BSC testnet

The owner ran the three upgrades from the fresh-prices change (PR #60).

## Changes

- TintPrices upgraded to 1.3.0 (adds `quoteOf`: price, confidence and age).
- TintSwapPool and the BNB Chain pool upgraded to 1.3.0, each with a 15 second swap price limit: swaps on an older price are refused, and each leg is priced at its cautious side of the confidence band.
- TintLimitOrders upgraded to 2.1.0 (fills only when the cautious price reaches the limit).
- `.openzeppelin/bsc-testnet.json` records the new implementations.

## Verification

- On chain: prices 1.3.0; pool and BNB Chain pool 1.3.0 with `swapMaxAge` 15; limit orders 2.1.0; plans 2.0.0 unchanged.
