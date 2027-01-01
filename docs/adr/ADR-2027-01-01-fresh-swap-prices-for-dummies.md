# Fresher prices for swaps, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2027-01-01-fresh-swap-prices.md](ADR-2027-01-01-fresh-swap-prices.md)

## What is the problem?

TintSwap trades at the price reported by Pyth, a price service. Today a swap may use a price up to a minute old, and the person swapping can choose which recent price to use. If the market jumps by more than our small fee within that minute, a fast trader can buy at the old, cheaper price and the pool loses money. Our security review flagged this to fix before real money is involved.

## What are we doing about it?

Two changes. First, swaps only accept a price from the last few seconds (15 to start, 10 or less later), instead of a minute. Scheduled buys and limit orders already fetch a fresh price right before they trade, so they keep working. Second, Pyth publishes how sure it is about each price (a small "plus or minus"). Every swap now uses the careful side of that range: you sell a little below the price and buy a little above it. Both sides of every swap are always calculated, so this still never reveals whether you bought or sold.

## What changes for people?

Swaps cost a touch more, usually a few hundredths of a percent, and the app shows it in the quote. If someone leaves the wallet pop-up open too long, the swap fails and asks them to try again, costing that small network fee. Limit orders only fill when the careful price reaches your limit. The owner upgrades three contracts once; nobody's money moves.

## What could go wrong?

If people are slow to confirm, some swaps will fail for being too old. We start with 15 seconds, measure how long real people take, and tighten it later; making confirmations one click (a separate proposal) helps. Tests prove an old-price trade no longer works and that buys and sells still look identical from outside.
