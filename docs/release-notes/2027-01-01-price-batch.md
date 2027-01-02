---
date: 2027-01-01
branch: fix/price-batch
base: dev
scenario-impact: none
---

# One refused price feed no longer breaks every price

Since the BNB Chain pool went live, `/api/prices` answered 502 on the live site and locally: our Pyth plan is not entitled to the DAI feed (Hermes 403, Pyth Pro "Not entitled: feed 202"), and the one batched request failed whole. The portfolio showed "unable to read balance" and quotes had no prices.

## Changes

- `fetchPrices` asks Hermes in one batch; when the batch is refused (403 or 404) it asks each feed on its own, keeps the ones that answer, and remembers refused feeds so later calls leave them out. A 401 (the key itself rejected) still fails loudly.

## Verification

- Red first: a snapshot with one refused feed threw "The price service answered 403."; it now returns the other prices and the second call sends one batch without the refused feed. A rejected key still throws.
