# A Portfolio page like Uniswap's, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-31-portfolio.md](ADR-2026-12-31-portfolio.md)

## What is the problem?

People want one place to see what they own and everything their wallet did. Today TintSwap only lists its own actions, and clicking one jumps to an outside website.

## What are we doing about it?

We add a Portfolio with three tabs: Overview (your total, quick buttons and highlights), Tokens (every token you hold, visible and hidden) and Activity (everything your wallet did on BNB Chain testnet, even outside TintSwap). Clicking an entry opens a details window with the amount, its value, who it went to, the network fee and a link to the receipt. To list everything a wallet did, we use NodeReal, BNB Chain's own data service, on its free plan, through our server so the key stays secret.

## What changes for people?

A new "Portfolio" link at the top. The old activity page moves into Portfolio. The owner creates a free NodeReal account and adds its key to the app's settings. No cost.

## What could go wrong?

NodeReal could be slow, down, or hit its free limit. Then the page still shows TintSwap's own actions and says the list may be incomplete. There is no chart of your balance over time, because there's no free record of past balances and we won't draw a made-up one.
