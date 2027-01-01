---
date: 2027-01-01
branch: fix/contract-audit
base: dev
scenario-impact: none
---

# Contract review fixes: safer prices, no lock-outs

A review of every contract found one critical price bug and two ways to block new schedules and orders. All three are fixed, with a full write-up in `docs/security/2027-01-01-contract-review.md`.

## Changes

- TintPrices 1.2.0: a Pyth Pro update must carry price, exponent and confidence for every feed (`IncompleteFeed`). Before, an update without its exponent could set any token's price far too high and empty the pool.
- TintSwapPool 1.2.0: refuses prices above `MAX_PRICE` (`PriceOutOfRange`) so the hidden math cannot overflow.
- TintPlans 1.1.0: a plan ends within `MAX_DURATION` (366 days) and its interval is at most that (`EndTooFar`, `IntervalTooLong`). The contract owner can cancel any plan; the rest always goes back to the plan owner.
- TintLimitOrders 1.1.0: the contract owner can cancel any order; the rest always goes back to the order owner.
- New `upgrade-privacy:bsc-testnet` script for plans and limit orders; the pool and price upgrade scripts and the privacy deploy script expect the new versions.
- Contracts exports: the new errors and constants in the ABIs.

## Removed

- Nothing.

## Verification

- Red before green for each fix; 126 contract tests pass, coverage at least 99% of lines per contract, Slither has no medium or higher finding, `validate-upgrades` passes.
- Not run: the testnet upgrades (the owner runs them).
