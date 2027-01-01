---
date: 2026-12-30
branch: feat/trade-orders
base: dev
scenario-impact: none
---

# Hidden limit orders and scheduled buys

The swap page now has Swap, Limit and Scheduled tabs. You can place a limit order whose amount and price stay hidden, and set up scheduled buys whose total, each buy and what you got stay hidden.

## Changes

- Tabs above the card on `/swap`, `/limit` and `/scheduled` (not on the home page). The header's Trade menu lists Swap, Limit and Scheduled.
- Limit (`/limit`, feature `orders`): pick the token to sell and the one to buy, a hidden amount, Buy low or Sell high, a hidden limit price (with the live price and Now, 1%, 5% and 10% chips) and an end after 1, 3 or 7 days. One wallet confirmation: `confidentialTransferAndCall` on the sell token, with the amount hidden for (token, you) and the limit price hidden for (`TintLimitOrders`, you), as `PoolJobs.inputFrom` checks.
- Your open orders: tokens, side and end are public; amount, limit price and whether it filled reveal for the owner (the reveal permit now also covers the orders book). Try now calls `tryFill` with fresh Pyth Pro updates from `/api/prices` and pays their fee. Close order calls `cancel`.
- Scheduled (`/scheduled`): pick tokens, a hidden total, every hour, day or week, and 1 to 52 buys. The total is split evenly per buy; the plan ends half a step after the last buy. Created with `confidentialTransferAndCall` to `TintPlans` carrying the plan terms in the exact `Terms` tuple order.
- Your scheduled buys: next buy time, buys left, Run now when due, Stop and get the rest back. What each buy got is read from recent `PlanRan` events and revealed for the owner.
- While `bscTestnetDeployment.limitOrders` or `.plans` is null, the page shows "Coming soon: being set up on the network" instead of the form.
- Activity: new `limit` (placed, tried, cancelled) and `plan` (created, ran, cancelled) entries, recorded locally when the action lands, with wording in the activity row, the statement and What others see.
- Contract refusals for orders and plans map to plain sentences.
- Shared moves: `freshUpdates` moved from the swap hook to `lib/price-updates.ts`; `useNow` moved from the faucet feature to `hooks/`; `TradeCard` takes an optional `heading`; `useRevealPermit` takes extra books to cover.

## Removed

- The swap hook's private copy of the price update fetcher, and the faucet's private `useNow` (both moved, not duplicated).

## Verification

- `pnpm preflight` passes.
- Not checked with a wallet: placing, trying, closing, creating, running and stopping need the books deployed and the owner's signature.
