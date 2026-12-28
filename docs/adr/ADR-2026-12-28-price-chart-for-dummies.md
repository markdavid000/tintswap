# A price chart beside the swap, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-28-price-chart.md](ADR-2026-12-28-price-chart.md)

## What is the problem?

On Uniswap, a small chart button next to the settings opens a price chart beside the swap. You can see how a token's price moved over the last hour, day, week, month or year before you trade. TintSwap has no chart yet, so it feels less complete than the apps people already use.

## What are we doing about it?

We add the same button and a chart card that slides out beside the swap box, with real prices from Pyth, the price service TintSwap already uses. You pick a range (1H, 1D, 1W, 1M, 1Y) and run your finger or mouse along the line to see the price at any moment. The line is green when the price went up over that range and red when it went down.

The chart follows the token you're selling. For a dollar coin such as USDT, whose price barely moves, it shows the token you're buying instead.

We are not building Uniswap's full token page for now. Much of it is trading volume and pool size, which TintSwap deliberately keeps private, so it would be half empty. We can add a slimmer page later if there's time.

## What changes for people?

People see real, live charts for every token, including Bitcoin, gold, Tesla and the euro. The chart only shows public market prices. It never reveals anything about what people trade on TintSwap. It costs about a day of work, adds no new software, and uses the Pyth key we already have.

## What could go wrong?

If Pyth's chart service goes down, the chart shows a short message with a retry button, while swapping keeps working. Stocks, gold and the euro show gaps when their markets are closed, such as overnight and at weekends. That's real, not a fault.
