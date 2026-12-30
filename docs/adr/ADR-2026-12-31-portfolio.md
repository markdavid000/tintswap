# ADR-2026-12-31: Portfolio with overview, tokens and full wallet activity

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-31 (Portfolio in the header as a dropdown with Overview, Tokens and Activity; /portfolio stays and shows the overview; Developers is a main feature in the header)
- **Companion:** [ADR-2026-12-31-portfolio-for-dummies.md](ADR-2026-12-31-portfolio-for-dummies.md)

## Context

The owner wants a Portfolio like Uniswap's (checked in the browser on 2026-12-31): tabs Overview, Tokens and Activity (we skip Pools and NFTs).

- Uniswap Overview: total balance, a balance chart, action tiles (Send, Receive, Buy, More), top tokens, recent activity with "View all".
- Uniswap Tokens: table with token, price, balance, value, allocation; a collapsed "Hidden tokens" group.
- Uniswap Activity: table with Time, Type, Amount (with value), Address; filters by type and time; search. It lists every transaction of the wallet on the chain, not only Uniswap ones. Clicking a row opens a details window: type, date and time, amount and its value in the local currency, network, recipient, network cost, the receipt link, submitted time, Close, and a "⋯" menu with "Copy receipt ID".

Today TintSwap has `/activity` (TintSwap events only, read from a public node over the last two days plus entries saved in the browser), and rows open BscScan directly.

Listing every transaction of a wallet needs an indexer; a plain node cannot list transactions by address, and native BNB transfers leave no logs. Free options checked:

- Etherscan API V2 (which replaced the BscScan API): BNB Chain mainnet and testnet are paid only.
- Moralis wallet history: testnets were cut on 2026-06-15; BSC testnet support is unclear.
- NodeReal MegaNode (BNB Chain's own provider): free plan covers BSC testnet with archive data; `nr_getTransactionByAddress` costs 250 units per call; the free quota is 10M or 100M units a month (sources differ), so 40,000 calls or more a month. Needs a free API key.

The owner allows free plans only.

## Options considered

### Option A: TintSwap activity only

Keep today's data. Cheap, but misses transfers made in wallets or other apps, which the owner asked for.

### Option B: NodeReal free plan through our server, merged with TintSwap events

A server route `/api/wallet-history?address=` calls `nr_getTransactionByAddress` (sent and received, BNB and token transfers) with `NODEREAL_API_KEY` from the server environment, caches each address for 60 seconds, and returns plain records. The browser merges them with TintSwap's own decoded events (which carry richer meaning: swap, shield, send, claim) so a TintSwap action shows once, with TintSwap's wording.

### Option C: scan token transfer logs from a public node

No key, but no native BNB transfers and only a short block window.

## Decision

Option B, with Option C's log reading kept as the fallback when the key is missing or NodeReal fails (the page says the list may be incomplete).

1. Routes `/portfolio` and `/portfolio/overview` (Overview), `/portfolio/tokens`, `/portfolio/activity`. `/activity` is removed and the wallet panel's "See all" points to `/portfolio/activity`. The header gets a "Portfolio" hover menu (Overview, Tokens, Activity, centred like Trade and Privacy) and a top-level "Developers" link.
2. Overview: total value in the local currency (visible balances plus revealed hidden balances, priced with the live price book; hidden balances not yet revealed are counted as "hidden" with a reveal button, never guessed), action tiles Send, Receive, Shield, Swap, the top five tokens and the latest five activity entries with "View all". No balance chart: there is no free history of past balances, and drawing one from guesses would be fake data.
3. Tokens: one table, columns Token, Price, Visible balance, Hidden balance (tinted until revealed), Value, Allocation; tokens you don't hold are collected under a collapsed "Tokens you don't hold (n)".
4. Activity: table Time, Type, Amount (with value), Address; filters for type and time range; search by token or address. Rows open a details window built from the receipt and transaction (`getTransaction`, `getTransactionReceipt`): type, date and time, amount and value (hidden amounts stay hidden), network "BNB Chain testnet", from or to, network cost (gas used times effective price, valued in the local currency), the receipt link to BscScan, submitted time, Close, and a "⋯" menu with "Copy receipt ID". Statements keep working from the same entries.
5. Non-TintSwap entries are typed as Sent, Received (BNB or a token, using the token list for TintSwap and official tokens, otherwise the contract's symbol), or "Used an app" with the contract address.

## Diagram

```
browser ──/api/wallet-history──► Next route ──nr_getTransactionByAddress──► NodeReal (free key, server only)
   │                                (60 s cache per address)
   ├── public node: TintSwap events (swap, claim, shield, send) + saved browser entries
   └── merge by receipt id ──► Portfolio Activity table ──click──► details window (receipt + transaction from the node)
```

## Consequences

- Better: one place to see everything a wallet did, with details instead of jumping to BscScan; a stronger demo.
- Cost: one new server secret `NODEREAL_API_KEY` (free account created by the owner) in `.env.local` and on Vercel; NodeReal limits apply; cached to stay far below them.
- Removed: `/activity` route and its page (moved into Portfolio); the row's direct BscScan link (now inside the details window).
- Packages: none.

## Verification

- Unit tests for the route (key missing, NodeReal error, cache), the merge (TintSwap entry wins over the plain record for the same receipt), the details builder (network cost, hidden amount stays hidden), and every page state (no wallet, wrong network, loading, empty, error, ready, filters, search).
- On BSC testnet with the owner's wallet: a TintSwap swap, a faucet claim and a plain BNB transfer from the wallet app all appear; opening each shows correct details.
