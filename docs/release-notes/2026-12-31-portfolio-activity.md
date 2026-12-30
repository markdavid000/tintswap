---
date: 2026-12-31
branch: feat/portfolio-activity
base: dev
scenario-impact: none
---

# Portfolio Activity: the full wallet history with a details window

Activity now lives at `/portfolio/activity`, inside the Portfolio frame. It lists everything the wallet did on BNB Chain testnet, not only on TintSwap, and every row opens a details window instead of jumping to BscScan.

## Changes

- New server route `GET /api/wallet-history?address=`: checks the address, asks NodeReal's `nr_getTransactionByAddress` twice, once for sent and once for received (BNB and token moves, up to 2 pages of 100 each), merges them newest first with `NODEREAL_API_KEY`, and keeps each address for 60 seconds in server memory. It returns plain records `{hash, time, from, to, value, token?, kind}`. Without a key, or when NodeReal fails, it answers `{status: "unavailable"}` and never fake data; the key is never logged or returned.
- Merge: TintSwap's own entries (swap, free tokens, free BNB, shield, unshield, send) win over plain records with the same receipt. Other records become Sent, Received (BNB or a token, named from the token list, then from the token itself, then "a token") or "Used an app".
- Table like Uniswap's Activity tab: Time, Type, Amount (with value in your currency), Address. Filters for type and time, plus search by token or address. Phone width shows stacked rows. Hidden amounts stay hidden.
- Details window: title, date and time, amount and value, network, from and to with copy buttons, network fee from the receipt valued in your currency, the receipt link to BscScan, submitted time, Close, and a "⋯" menu with "Copy receipt ID".
- When the wallet history is unavailable, the page shows TintSwap's activity with a note that the list may be incomplete.
- The wallet panel's "See all" and the privacy page's "See all" open `/portfolio/activity`. Download statement stays on this page and covers the TintSwap entries the filters show.

## Removed

- The `/activity` route, its own heading and connect states (the Portfolio frame owns them), the day groups and the old filter bar. Rows on this page no longer link straight to BscScan. The shared activity row's unused clock time option.

## Verification

- `pnpm preflight` passes.
- Route tests with mocked NodeReal answers (missing key, service error, mapping, paging, cache, bad address). On the local server the route answered 503 "unavailable" without a key and 400 for a bad address; `/portfolio/activity` loads and `/activity` is gone.
- Live on BSC testnet with the owner's key: the route returned 31 records (5 BNB, 14 token, 12 app use) for the owner's wallet in 1.5 s, and 5 ms from the cache on the second ask.
- Not checked: the page with a connected wallet in a browser.
