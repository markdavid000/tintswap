---
date: 2027-01-01
branch: feat/hidden-direction
base: dev
scenario-impact: limit orders and scheduled buys move to new contracts; both screens show "Coming soon" until the owner deploys them
---

# Hidden direction for limit orders and scheduled buys, and calmer cards

Nobody watching the network can now tell which way a limit order or scheduled buy trades: both tokens go in, both legs are swapped and both tokens come out every time, one of them a hidden zero, just like a swap. The Limit card is rebuilt to match the swap card, and both cards lose their notes.

## Changes

- `TintPlans` 2.0.0 and `TintLimitOrders` 2.0.0 (ADR-2027-01-01-hidden-direction): terms store `tokenA < tokenB` and a hidden `ebool sellsA`; no plain side, `tokenIn` or `tokenOut` in storage or events. New `create(Terms)` verifies every input for the caller (`FHE.fromExternal`), pulls hidden amounts from both tokens with `confidentialTransferFrom`, keeps the side that matches `sellsA` and returns the other side in the same call. Runs and tries swap both legs with `swapEncrypted` and pay both tokens; cancel returns both tokens. Limit hit is `select(sellsA, limit <= p, limit >= p)` with `p` the price of A in B. `PRICE_UNIT` is now 1e12 so the price stays precise whichever token comes first. Kept from #36: `MAX_DURATION`, per-account and total caps, owner cancel with funds to the plan or order owner.
- Events: `PlanCreated(planId, owner, tokenA, tokenB, interval, endsAt)`, `PlanRan(..., paidA, paidB)`, `PlanCancelled(..., returnedA, returnedB)`, `OrderPlaced(orderId, owner, tokenA, tokenB, expiresAt)`, `OrderTried(..., price, paidA, paidB)`, `OrderCancelled(..., returnedA, returnedB)`.
- `PoolJobs`: `deposit`, `swapSide`, `split`, `payBoth`, `requirePair` (now also refuses pairs out of order with `UnorderedPair`).
- HCU measured in tests: create 2.51M (depth 0.74M), run 9.63M (depth 3.60M), tryFill 9.91M (depth 3.64M), limits 20M / 5M.
- Keeper: reads `tokenA`/`tokenB`; `run` and `tryFill` unchanged.
- Deployment record: the 2026-12-31 proxies move to `retired`; `plans` and `limitOrders` are empty until the new deploy. New `retire-jobs:bsc-testnet` pauses every retired proxy.
- Limit card: "When 1 [token] is worth [price] [token]" with Market / +1% / +5% / +10% and a flip, then You sell and You buy panels like the swap (You buy is the price times the amount), an Expires row (1, 3 or 7 days) and one button. The price starts at the market price.
- Scheduled card: the same four inputs; the total sits in the button ("Start buying · 250 USDT in all"). The total block, schedule sentence and note are gone.
- Both cards: one info button at the right end of the header (shared `InfoTip`, copied from the calm cards work).
- Lists: the pair shows with a "Hidden direction" marker until you reveal; reveal shows the direction, amounts, price and status. Each buy is read from both paid amounts.
- Creating asks once per token to let the contract move it (like the swap), then one confirmation.

## Removed

- `onConfidentialTransferReceived`, `PoolJobs.inputFrom`/`accepted`, `Side`, `SameToken`, the `upgrade-privacy` script, the buy/sell toggle, the "Ends in" dropdown, the note texts, `filledHint`, and `shortDate`.

## Verification

- Contracts: 131 tests pass; `coverage:check` passes (PoolJobs 97.4%, plans and orders 100% of lines); `validate-upgrades` passes; Slither 0.11.6 reports no medium or higher.
- Web: orders tests pass, including zero on the unused side, fixed token order, the new limit layout, no note text and the info button.
- Browser: the limit card was seen at phone width; a full light and dark, desktop and mobile pass was not possible. Not checked with a wallet: a real create, run, try or cancel on BSC testnet.
