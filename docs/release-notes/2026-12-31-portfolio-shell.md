---
date: 2026-12-31
branch: feat/portfolio-shell
base: dev
scenario-impact: needs_automation
---

# Portfolio with Overview and Tokens, and Developers in the menu

There is now a Portfolio in the menu. Overview shows what your wallet is worth in your local currency, quick actions, your top tokens and your latest activity. Tokens lists every token with its price, visible and hidden balance, value and share of the total.

## Changes

- Menu: Trade, Shield, Send, Portfolio (hover list: Overview, Tokens, Activity), Privacy, Developers, Faucet. Developers stays in the footer too. The menu shows from 768 px wide; Developers and Faucet join it from 1024 px, and the text grows at 1280 px.
- Portfolio frame (`/portfolio` layout): wallet row with the avatar and short address, tabs Overview, Tokens and Activity with the current tab underlined (`/portfolio` counts as Overview), and the connect and wrong network states. The Activity tab page itself comes from the activity branch and is wrapped by this layout.
- Overview (`/portfolio`, `/portfolio/overview`): total value of visible balances plus revealed hidden balances, priced with the live price book in the chosen currency. While hidden balances are not revealed the total counts only what is visible and a tinted "Hidden balances" chip offers Reveal; nothing is guessed. Tiles Send, Receive (a window with the address and a copy button), Shield and Swap. Top five tokens by value and the latest five activity entries with "View all". No balance chart (see the decision record).
- Tokens (`/portfolio/tokens`): one table with Token, Price, Visible balance, Hidden balance (tinted until revealed, Reveal in the column header), Value and Allocation, sorted by value. Tokens you don't hold sit in a closed "Tokens you don't hold (n)" group. On phones each token becomes a card.
- `usdValue` moved from the swap feature to `src/lib/price-book.ts` now that two features use it.

## Removed

- `usdValue` from `features/swap/lib/quote.ts` (moved, not duplicated).

## Verification

- Tests: header order, links and centred lists; frame tabs, current tab, connect, wrong network and loading; holdings maths (sorting, allocation, sealed balances never guessed, euros, missing prices); `useHoldings` states; Overview (loading, revealed, sealed, empty, error, five latest entries, actions and receive copy); Tokens (loading, error, sorting, allocation, closed group, sealed column reveal, nothing held).
- `pnpm preflight` passes.
- Not checked in a browser: the browser tool could not reach the local server from this machine, so the look at each width and in dark mode, and the pages with a real wallet, still need a check.
