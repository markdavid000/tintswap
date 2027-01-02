# Getting live prices working again, in plain English

- **Status:** Superseded by [ADR-2027-01-02-signed-prices-for-dummies](ADR-2027-01-02-signed-prices-for-dummies.md)
- **Technical version:** [ADR-2026-12-30-pyth-pro-prices.md](ADR-2026-12-30-pyth-pro-prices.md)

## What is the problem?

TintSwap gets live prices for Bitcoin, Ether, gold, stocks and the rest from Pyth, a price service. In August Pyth moved to a new system, and the old Pyth contract on the BNB test network stopped accepting its prices. So every swap with a live-priced token fails before it starts. Swaps between the two dollar tokens still work because they don't need a live price.

## What are we doing about it?

We update our own price contract so it reads prices from Pyth's new system, Pyth Pro, which is the only one Pyth supports on the BNB test network now. Pyth Pro has every token we list. Our price contract is built to be upgraded in place, so it keeps its address, and the swap pool doesn't change at all.

## What changes for people?

Nothing visible: swaps with Bitcoin, Ether, gold and the others simply work. Prices are still checked by the network itself rather than trusted from us. The work is about a day: the contract change with its tests, a small change in how the app fetches prices, and one upgrade run by the owner wallet.

## What could go wrong?

Pyth changes the key that signs its prices on 7 January 2027, a week before the deadline. Pyth's own contract handles that, but we'll confirm it during the build, and a test swap after the upgrade shows it working end to end.
