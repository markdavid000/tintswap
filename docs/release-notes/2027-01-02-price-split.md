---
date: 2027-01-02
branch: fix/price-split
base: dev
scenario-impact: none
---

# Narrow a refused price batch down without bursts, and reuse prices for a few seconds

The first fix (PR #63) asked for every feed in parallel after a refused batch; Pyth refused the burst, so every feed was marked refused and `/api/prices` answered with no prices.

## Changes

- A refused batch (403 or 404) is split in halves and retried one request at a time until the refused feed is found; other feeds keep their prices. A 401 or other error still fails loudly.
- A refused feed is skipped for 10 minutes, then tried again, so the app recovers by itself.
- The server reuses the last price answer for 5 seconds for the same feeds, which cuts requests to Pyth.

## Verification

- Red first: with a service that refuses concurrent requests, 12 feeds with one refused returned 1 price; now 11, in at most 10 sequential requests. Reuse test: two snapshots within 5 s make one request.
- Live diagnosis on 2027-01-02: the Pyth key now answers "Not entitled" for every feed on Hermes and 429 on Pyth Pro, so prices stay empty until the key's plan on Pyth's side is sorted; this change recovers automatically when it is.
