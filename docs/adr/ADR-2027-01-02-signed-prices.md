# ADR-2027-01-02: Signed prices mirrored from Chainlink

- **Status:** Accepted
- **Approved by:** markdavid000, 2027-01-02
- **Companion:** [ADR-2027-01-02-signed-prices-for-dummies.md](ADR-2027-01-02-signed-prices-for-dummies.md)

## Context

Every price in TintSwap comes from Pyth ([ADR-2026-12-30-pyth-pro-prices](ADR-2026-12-30-pyth-pro-prices.md)):

- **Display.** `apps/web/src/lib/pyth.server.ts` reads Hermes snapshots for `/api/prices`; `use-live-prices` polls it.
- **Trades.** The same route fetches a signed Pyth Pro (Lazer) EVM update. The swap (`use-swap.ts`), plans and limit orders (`wallet-steps.ts`) and the keeper (`scripts/keeper-run.ts` through `scripts/pyth-pro.ts`) pass it as `priceUpdates`. The pool (`_applyPriceUpdates`) and `PoolJobs.refreshPrices` call `TintPrices.pythUpdateFee` and `updatePyth`, which verifies it with `PYTH_PRO` and stores `{price, exponent, confidence, publishTime}` per `uint32` feed id.
- **Use.** `TintSwapPool` 1.3.0 (both pools) reads `quoteOf` and refuses a price older than `swapMaxAge` (15 s); each leg uses `price − conf` for the sold token and `price + conf` for the bought one ([ADR-2027-01-01-fresh-swap-prices](ADR-2027-01-01-fresh-swap-prices.md)). `TintLimitOrders` 2.1.0 compares the limit with those conservative ratios. `TintPrices` 1.3.0 caps confidence at 1% of the price and `maxAge` at 120 s.

On 2027-01-02 every request failed. Since the Pyth Core upgrade of 2026-08-26 Hermes needs an API key. The owner's account is on the free plan and the dashboard says "Upgrade to a paid plan to generate a Pyth Pro API key". The old trial key now gets "Not entitled" from Hermes and HTTP 429 from Pyth Pro. Result: no prices on screen, no signed update, so every swap, plan run and limit-order fill fails.

Constraints: the owner has no budget (free plans only, see project memory "Free plans only"); the app runs on BSC testnet (chain 97), where Chainlink publishes no useful price feeds; hidden direction and the conservative per-leg pricing must keep working; contracts are UUPS with ERC-7201 storage, changes append-only.

### Chainlink main-network feeds (researched 2027-01-02)

Every TintSwap token except VOO has a standard Chainlink price feed on **BNB Smart Chain main network (chain 56)**, so one chain and one RPC call covers the whole list. Values below are from Chainlink's feed directory and were read live with `latestRoundData` through `https://bsc-rpc.publicnode.com` on 2027-01-02 13:13 UTC (a Saturday; 1 January was an NYSE holiday). All proxies below are the plain 8-decimal feeds, not the 18-decimal "shared SVR" variants or hidden duplicates.

| TintSwap token(s)      | Chainlink pair | BSC proxy                                    | Dec | Heartbeat | Deviation | Market hours    | Read (answer, round age) |
| ---------------------- | -------------- | -------------------------------------------- | --- | --------- | --------- | --------------- | ------------------------ |
| BTC, BSC_BTCB          | BTC / USD      | `0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf` | 8   | 60 s      | 0.1%      | Crypto 24/7     | 46 931.06, 28 s          |
| ETH, BSC_ETH           | ETH / USD      | `0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e` | 8   | 60 s      | 0.1%      | Crypto 24/7     | 1 524.66, 41 s           |
| BNB (WBNB)             | BNB / USD      | `0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE` | 8   | 27 s      | 0.1%      | Crypto 24/7     | 447.31, 19 s             |
| XAU                    | XAU / USD      | `0x86896fEB19D8A607c3b11f2aF50A0f239Bd71CD0` | 8   | 600 s     | 0.2%      | Precious metals | 3 578.49, 297 s          |
| SOL                    | SOL / USD      | `0x0E8a53DD9c13589df6382F13dA6B3Ec8F919B323` | 8   | 600 s     | 0.2%      | Crypto 24/7     | 57.44, 313 s             |
| XRP, BSC_XRP           | XRP / USD      | `0x93A67D414896A280bF8FFB3b389fE3686E014fda` | 8   | 600 s     | 0.2%      | Crypto 24/7     | 0.7194, 160 s            |
| DOGE                   | DOGE / USD     | `0x3AB0A0d137D4F946fBB19eecc6e92E64660231C8` | 8   | 47 s      | 0.2%      | Crypto 24/7     | 0.04366, 11 s            |
| XAG                    | XAG / USD      | `0x817326922c909b16944817c207562B25C4dF16aD` | 8   | 600 s     | 0.2%      | Precious metals | 42.297, 216 s            |
| EUR                    | EUR / USD      | `0x0bf79F617988C472DcA68ff41eFe1338955b9A80` | 8   | 600 s     | 0.2%      | Forex           | 1.05424, 424 s           |
| TSLA                   | TSLA / USD     | `0xEEA2ae9c074E87596A85ABE698B2Afebc9B57893` | 8   | 86 400 s  | 0.5%      | NYSE            | 390.46, 16.5 h           |
| VOO (gap, see below)   | SPY / USD      | `0xb24D1DeE5F9a3f761D286B56d2bC44CE1D02DF7e` | 8   | 86 400 s  | 0.5%      | NYSE            | 722.85, 16.8 h           |
| QQQ                    | QQQ / USD      | `0x9A41B56b2c24683E2f23BdE15c14BC7c4a58c3c4` | 8   | 86 400 s  | 0.5%      | NYSE            | 662.45, 17.2 h           |
| BSC_USDT               | USDT / USD     | `0xB97Ad0E74fa7d920791E90258A6E2085088b4320` | 8   | 900 s     | 0.1%      | Crypto 24/7     | 0.99891, 210 s           |
| BSC_USDC               | USDC / USD     | `0x51597f405303C4377E36123cBc172b13269EA163` | 8   | 900 s     | 0.1%      | Crypto 24/7     | 0.99981, 688 s           |
| BSC_DAI                | DAI / USD      | `0x132d3C0B1D2cEa0BC552588063bdBb210FDeecfA` | 8   | 900 s     | 0.1%      | Crypto 24/7     | 0.99956, 679 s           |
| BSC_BUSD (stays fixed) | BUSD / USD     | `0xcBb98864Ef56E9042e7d2efef76141f15731B82f` | 8   | 900 s     | 0.5%      | Crypto 24/7     | 0.99963, 755 s           |
| USDT, USDC (test)      | none needed    | fixed 1.00 today, unchanged                  |     |           |           |                 |                          |

Gaps and how they are handled:

- **VOO.** Chainlink has no VOO (or IVV, SPX) feed on BNB Smart Chain, Ethereum or Base; the closest S&P 500 feed is SPY / USD. Proposal: price `tVOO` from SPY / USD and label it "S&P 500 fund" in the app, with the developers page saying it follows SPY. Real VOO trades at roughly nine tenths of SPY, so the number differs from a VOO quote; a fixed owner-set ratio was considered and rejected because it drifts and is one more thing to maintain. Hiding VOO is the fallback if the owner prefers exact names.
- **BTCB.** No separate BTCB / USD feed is listed; it uses BTC / USD, as it does on Pyth today.
- **BUSD.** The feed exists but is in Chainlink's "medium" risk category and BUSD is retired; it stays on a fixed 1.00 as today.
- **Equities (TSLA, SPY, QQQ).** Updated only in NYSE hours, with a 24 h heartbeat. The 24/5 variants (`TSLA-USD (24/5)` and others) exist only on Ethereum and are in the "new" category; not used.
- **Markets closed.** On a Saturday the forex and metals rounds were still only 3 to 7 minutes old (the heartbeat republishes the last value), so round age alone cannot detect a closed market. The server needs a market-hours calendar (below).
- **Ethereum as a backup chain.** Crypto feeds exist on Ethereum too, but with 3 600 s heartbeats and 0.5% deviation (BNB / USD 86 400 s, 1%), so they are a poor backup. Not used; a second BSC RPC provider is the backup instead.

### Free public RPCs for BNB Smart Chain (tested 2027-01-02 with `eth_call`, no key)

| Endpoint                             | Answered `latestRoundData` |
| ------------------------------------ | -------------------------- |
| `https://bsc-rpc.publicnode.com`     | yes                        |
| `https://bsc-dataseed.bnbchain.org`  | yes                        |
| `https://bsc-dataseed2.bnbchain.org` | yes                        |
| `https://bsc-dataseed1.defibit.io`   | yes                        |
| `https://1rpc.io/bnb`                | yes                        |
| `https://bsc.drpc.org`               | HTTP 429 on first call     |
| `https://rpc.ankr.com/bsc`           | refused: needs an API key  |
| `https://binance.llamarpc.com`       | name did not resolve       |
| `https://bsc.meowrpc.com`            | refused `eth_call`         |

Multicall3 is deployed at `0xcA11bde05977b3631167028862bE2a173976CA11` on chain 56 (checked with `eth_getCode`), so all feeds are one `eth_call`.

Sources: Chainlink price feed addresses, BNB Chain tab (`https://docs.chain.link/data-feeds/price-feeds/addresses?network=bnb-chain`); the machine-readable directory that page is built from (`https://reference-data-directory.vercel.app/feeds-bsc-mainnet.json`, `feeds-mainnet.json`, `feeds-ethereum-mainnet-base-1.json`); per-feed pages such as `https://data.chain.link/feeds/bsc/mainnet/btc-usd`; market hours and risk categories (`https://docs.chain.link/data-feeds/selecting-data-feeds`); the `AggregatorV3Interface` reference (`https://docs.chain.link/data-feeds/api-reference`).

## Options considered

### Option A: pay for Pyth, or another paid oracle

Works with the least code. Violates the no-budget rule. Rejected for now; it is the mainnet answer.

### Option B: Chainlink on BSC testnet

Chainlink's BSC testnet feeds are a handful of crypto pairs with slow, unreliable updates; no metals, forex or equities. Rejected.

### Option C: another free push oracle on BSC testnet (RedStone, API3, DIA, Supra)

Testnet coverage for our 14 assets is partial and each brings its own payload format, verifier contract and quota rules, the same dependency that just broke. Rejected.

### Option D: owner pushes prices on-chain on a schedule

A cron sends `setPrice` transactions. Every update costs a network fee from a funded wallet, prices are only as fresh as the cron (GitHub Actions runs every five minutes at best), far outside `swapMaxAge` 15 s. Rejected.

### Option E: mirror Chainlink main-network prices, signed by TintSwap's server (chosen)

The server reads Chainlink on BSC main network through free public RPCs, signs `{feed, price, source time, publish time}` with a dedicated key, and the existing update path carries the signature into `TintPrices`, which checks it on-chain. Pull model like Pyth Pro, so freshness, conservative pricing, hidden direction and the callers' shape all stay. Costs nothing. The honest limit: on-chain, the price is vouched for by TintSwap's server, not by an oracle network.

## Decision

Option E.

### `TintPrices` 1.4.0

1. `SourceKind` gains `Signed` (appended after `Pyth`, so stored values keep their meaning). A signed source reuses `Source {kind, maxAge, fixedPrice = 0, pythId}` with `pythId` holding the `uint32` feed id, renamed to `feedId` with an `@custom:oz-renamed-from pythId` annotation. Feed ids keep today's Pyth Pro numbers (BTC 1, ETH 2, ...), so `config/tokens.ts` and `storedPrice(feedId)` stay keyed the same.
2. Appended to `TintPricesStorage`: `address priceSigner` and `mapping(uint32 feedId => SignedFeed)` with `SignedFeed {uint16 spreadBps; uint16 maxMoveBps; uint32 maxSourceAge}`. Owner-only `setPriceSigner(address)` (emits `PriceSignerSet`) and `setSignedSource(token, feedId, maxAge, spreadBps, maxMoveBps, maxSourceAge)` (bounds: `maxAge` 1 to 120, `spreadBps` 1 to 100, `maxMoveBps` 1 to 5 000, `maxSourceAge` 1 to 172 800; emits `SignedSourceSet`). `upgradeToAndCall` with `reinitializer(2)` sets the signer and `__EIP712_init("TintPrices", "1")` (OpenZeppelin `EIP712Upgradeable`, its own ERC-7201 slot).
3. Update format: `bytes4("TINT") ‖ abi.encode(uint64 publishTime, Entry[] entries, bytes signature)`, `Entry {uint32 feedId; int64 price; uint64 sourceTime}`, price in 8 decimals (exponent −8). The signature is EIP-712 over `PriceBatch(uint64 publishTime,Entry[] entries)Entry(uint32 feedId,int64 price,uint64 sourceTime)` with domain `{name "TintPrices", version "1", chainId, verifyingContract = the proxy}`, so it cannot be replayed on another chain or contract.
4. Checks per update, reverting with a named error: recovered signer equals `priceSigner` (`BadPriceSigner`); `publishTime <= block.timestamp + 5` (`FuturePrice`); per entry: the feed is configured (`InvalidFeedId`), `price > 0` (`InvalidPrice`), `sourceTime <= publishTime` and `publishTime - sourceTime <= maxSourceAge` (`StaleSource`), and, when the stored price is younger than 600 s, `|price − stored| <= stored × maxMoveBps / 10 000` (`PriceMoveTooLarge`). An entry whose `publishTime` is not newer than the stored one is skipped, exactly as `_store` does today; that monotonic publish time is the replay protection, so no nonce is needed.
5. Stored value: `{price, exponent −8, confidence = price × spreadBps / 10 000, publishTime}`. `_quoteOf` serves `Signed` through the existing code path (age against `maxAge`, the 1% confidence cap, normalisation), so `quoteOf`, `priceOf` and `currentPrice` are unchanged for callers. Confidence is set by the owner per token, not by the signer, so a signer cannot shrink the spread.
6. `updatePyth(bytes[])` and `pythUpdateFee(bytes[])` keep their selectors because deployed `TintSwapPool` 1.3.0 calls them; `updatePyth` now accepts only signed updates and `pythUpdateFee` returns 0. `updatePrices(bytes[])` is added as the same function under an honest name for new callers. The Pyth Pro parser, `PYTH_PRO` immutable, verification fee, `setPythSource` and the `Pyth` branch of `_quoteOf` are removed (the constructor takes no argument; the unused `pyth` storage field and `Pyth` enum value stay for layout). The old names are dropped in the next pool upgrade.
7. Spread (`spreadBps`) starts at Chainlink's deviation threshold for the feed, the largest move Chainlink lets pass without a new round: 10 for BTC, ETH, BNB and the stablecoins; 20 for SOL, XRP, DOGE, XAU, XAG, EUR; 50 for TSLA, SPY, QQQ. `maxSourceAge` is heartbeat plus a margin (crypto 60 s feeds 180; 600 s feeds 1 200; stablecoins 1 800; equities 90 000). `maxMoveBps` starts at 300 for crypto, 200 for metals and forex, 1 000 for equities; `maxAge` 60 as today.

### `TintPlans` 2.1.0 and `TintLimitOrders` 2.2.0

`PoolJobs.refreshPrices` only calls `updatePyth` when the fee is non-zero, which would silently skip signed updates. It changes to call `prices.updatePrices(updates)` whenever `updates` is non-empty and forwards no value. Both contracts are redeployed as implementations and upgraded (no storage change). The pools need no upgrade.

### Server (`apps/web`)

- `src/lib/chainlink.server.ts` replaces `pyth.server.ts`. A viem client for chain 56 with `fallback` over the four working RPCs above (list overridable by `BSC_MAINNET_RPC_URLS`), one Multicall3 call for `latestRoundData` of every wanted feed, cached 2 s and shared between requests. A feed is left out (no fallback value) when the answer is not positive, `updatedAt` is in the future, the round is older than `maxSourceAge`, or its market is closed. The market calendar (`src/lib/market-hours.ts`) covers NYSE regular hours and holidays for equities and the forex/metals week (Sunday evening to Friday evening, New York time) following Chainlink's market-hours page.
- `/api/prices` keeps its shape `{prices, updates}`. `prices` is keyed by feed id and carries `{price, confidence, publishTime, sourceTime, marketOpen}`; `confidence` uses the same `spreadBps` the contract uses, so quotes match. When `ids` is given, `updates` holds one signed `PriceBatch` with `publishTime` = the server's current second. The app shows "Market closed" for a closed market and "Price unavailable" for any other missing feed, from the feature's `copy.ts`.
- Signing uses viem `signTypedData` with `PRICE_SIGNER_PRIVATE_KEY`, a new dedicated key that holds no funds and never sends a transaction (not the relayer mnemonic, which holds BNB). It lives only in the server environment (`server-env.ts`, Vercel env, git-ignored `.env.local`), is never logged or returned, and a missing key makes update requests fail with 502 while display keeps working. Rate: at most one RPC multicall per 2 s and one signature per distinct feed set per second, whatever the traffic.
- Hooks: `price-updates.ts`, `use-swap.ts`, `wallet-steps.ts` and `use-live-prices.ts` change their id lists from `priceId` to `feedId`; `use-swap` and `wallet-steps` drop the `pythUpdateFee` read and send no value. `PriceSource` in `config/tokens.ts` becomes `{kind: "fixed"; usd} | {kind: "signed"; feedId; chainlink; spreadBps; maxSourceAge; maxMoveBps; market}`.
- Keeper: `keeper-run.ts` asks the app's `/api/prices?ids=...` for the signed batch instead of Pyth Pro, so the signer key stays in one place. `scripts/pyth-pro.ts`, the `PYTH_API_KEY` secret, `HERMES_URL` and `PYTH_PRO_URL` are removed; `TINTSWAP_APP_URL` (public, not a secret) is added to `keeper.yml`.

### Migration (owner runs, in order)

1. Deploy the web app with `PRICE_SIGNER_PRIVATE_KEY` set. Display prices return immediately.
2. `upgrade-prices:bsc-testnet` to 1.4.0 with the signer address (derived from the key, printed by `scripts/new-wallet.mjs`).
3. `use-signed-prices:bsc-testnet`, one new script: `setSignedSource` for every token in `TOKENS` and `OFFICIAL_TOKENS` whose config is `signed`, leaving fixed sources alone, then prints `sourceOf` for each. Swaps work from here.
4. `upgrade-plans:bsc-testnet` (a new script, modelled on `upgrade-limit-orders.ts`) and `upgrade-limit-orders:bsc-testnet`. Plans and limit orders work from here.
5. Set `TINTSWAP_APP_URL` in the keeper workflow and delete the `PYTH_API_KEY` secret.

## Diagram

```
 BNB Smart Chain main network (56)            TintSwap server (Next.js)                     BSC testnet (97)
 ┌─────────────────────────────┐   eth_call   ┌───────────────────────────────┐
 │ Chainlink proxies           │◄─multicall───│ chainlink.server.ts           │
 │ BTC ETH BNB SOL XRP DOGE    │  public RPCs │  cache 2 s, fallback RPCs     │
 │ XAU XAG EUR TSLA SPY QQQ    │  (no key)    │  drop: stale / closed / bad   │
 │ USDT USDC DAI               │──answer,────►│  market-hours.ts              │
 └─────────────────────────────┘  updatedAt   │                               │
                                              │ /api/prices                   │
                                              │  prices {feed: price, conf}   │──► app display, quotes
                                              │  updates [TINT‖batch‖sig]     │
                                              │  EIP-712, PRICE_SIGNER key    │
                                              └──────────────┬────────────────┘
                              keeper (GitHub Actions) ◄──────┤ same endpoint
                                                             │
           swap(..., updates) / run(..., updates) / tryFill(..., updates)
                                                             ▼
                                              ┌───────────────────────────────┐
                                              │ TintPrices 1.4.0              │
                                              │  recover signer == priceSigner│
                                              │  publishTime ≤ now + 5 s      │
                                              │  source age ≤ maxSourceAge    │
                                              │  move ≤ maxMoveBps            │
                                              │  store {price, conf = spread} │
                                              └──────────────┬────────────────┘
                                                             │ quoteOf
                                   TintSwapPool 1.3.0 (unchanged): age ≤ 15 s, sell at p − c, buy at p + c
                                   TintLimitOrders 2.2.0, TintPlans 2.1.0: refresh then trade
```

## Consequences

- Prices, swaps, plans and limit orders work again at no cost: public RPCs, no API key, no paid plan. Swaps get slightly cheaper in BNB because there is no Pyth verification fee; one `ecrecover` and the same storage writes per update.
- Trust changes. Today Pyth's signers vouch for a price; after this, TintSwap's server does. Anyone who gets `PRICE_SIGNER_PRIVATE_KEY` can set any price inside the guards. What they could do: walk a price by up to `maxMoveBps` per second (each update needs a newer publish time), then trade against the pools at that price and drain reserves. Mitigations: the key is server-only and never logged; the owner can replace it at once with `setPriceSigner` and stop trading with the pools' existing `pause`; the spread is owner-set so the signer cannot remove it; the move cap turns an instant drain into minutes, long enough for a monitor to notice. A keeper check that compares stored prices with Chainlink each run and alerts on a gap over 1% is a follow-up. On testnet the reserves are test tokens and faucet tokens, so the damage is bounded.
- **Mainnet needs a real oracle.** A single server key is not acceptable for real money; before mainnet the owner moves to a paid or decentralised oracle, and `TintPrices` keeps the source-kind design that makes that another upgrade.
- Chainlink's feeds move only on deviation or heartbeat, so a price can trail the market by up to the deviation threshold. That is charged to traders through `spreadBps` (0.1% to 0.5% per side, on top of the 0.3% fee); equities are the most expensive. Quotes in the app show it.
- Stocks and funds trade only in NYSE hours; gold, silver and the euro close at weekends. Those tokens show "Market closed" and their swaps, plans and limit orders wait. This is stricter than Pyth, which quoted some of these off-hours.
- `tVOO` follows SPY, not VOO. The developers page says so.
- Dependency on free public RPCs with no service guarantee; four providers with automatic fallback, and a failure shows "Price unavailable", never an old or made-up number. Reading BSC main network from a testnet app is read-only and moves no funds. Chainlink's terms for redistributing feed data must be read before mainnet; testnet display and testing are the intended free use.
- Upgrades: `TintPrices` 1.4.0 (append-only, checked by `validate-upgrades`), `TintPlans` 2.1.0, `TintLimitOrders` 2.2.0. Pools untouched. Generated ABIs change (`updatePrices`, `setSignedSource`, `setPriceSigner`, new errors and events; `setPythSource` removed).
- Removed: `pyth.server.ts`, `scripts/pyth-pro.ts`, `IPythPro.sol`, the Pyth Pro parser and its tests, `pythPriceIds`, the `pyth` price kind, env `PYTH_API_KEY`, `HERMES_URL`, `PYTH_PRO_URL`. [ADR-2026-12-30-pyth-pro-prices](ADR-2026-12-30-pyth-pro-prices.md) becomes "Superseded by ADR-2027-01-02-signed-prices" once this is accepted.
- Packages added or removed: none. viem (already used) covers multicall, fallback transports and EIP-712 signing; OpenZeppelin `EIP712Upgradeable` and `ECDSA` are in the installed contracts packages.

## Verification

- Hardhat, red first: `updatePyth` with a batch signed by the configured signer stores prices and `quoteOf` returns the price with `confidence = price × spreadBps / 10 000`; a batch signed by another key reverts `BadPriceSigner`; a batch signed for another chain id or contract address reverts; `FuturePrice`, `StaleSource`, `PriceMoveTooLarge` (and the 600 s gap exemption), `InvalidFeedId`, `InvalidPrice`; replaying an older batch changes nothing; `setSignedSource` and `setPriceSigner` bounds, events and `onlyOwner`; the reinitializer runs once.
- A pool 1.3.0 swap with a signed update succeeds with value 0 and is priced at bid and ask; the same swap 16 s later reverts `StalePrice`; buy and sell still emit identical events and calldata shapes.
- `TintPlans.run` and `TintLimitOrders.tryFill` with a signed batch refresh the price and trade; with an empty batch they use the stored price as before.
- `validate-upgrades` passes for the three contracts.
- Vitest: `chainlink.server.ts` decodes a multicall answer, falls back to the next RPC on failure, drops stale rounds, closed markets and non-positive answers, and signs a batch that `viem.verifyTypedData` accepts for the right signer; `/api/prices` returns 502 for updates when the key is missing and never includes the key in a response or log; `market-hours.ts` for weekends, NYSE holidays and daylight-saving changes; the swap card shows "Market closed" and "Price unavailable".
- Manual on BSC testnet after the owner runs the migration: prices show on every page; a swap, a plan run by the keeper and a limit-order fill succeed; TSLA shows "Market closed" on a weekend.
