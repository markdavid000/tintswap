# ADR-2026-12-28: Price chart beside the swap

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-28
- **Companion:** [ADR-2026-12-28-price-chart-for-dummies.md](ADR-2026-12-28-price-chart-for-dummies.md)

## Context

Uniswap's swap has a chart button beside the settings gear. It slides out a card next to the swap with the token's logo and name, its price, the change over the chosen range, and an area chart with 1H, 1D, 1W, 1M and 1Y ranges. Hovering scrubs along the line, showing the price and time at that point and fading the part after the cursor. The line turns red when the price fell over the range. An expand button opens a full token page.

The person asked for this feature. It makes TintSwap feel like a working product, and the prices are real: every TintSwap token is priced by a Pyth feed, or is a $1 coin.

Facts checked on 2026-12-28:

- Pyth retired its free history service (`benchmarks.pyth.network/v1/shims/tradingview`) on 2026-08-26; it now returns 404.
- Its replacement is the Pyth Pro History API, `https://pyth.dourolabs.app/v1/{channel}/history`, using the TradingView UDF format (`t`, `o`, `h`, `l`, `c` arrays). Since 2026-07-24 it requires a bearer API key; Pyth says to keep the key on the server. Volume is always 0.
- The `PYTH_API_KEY` we already hold works with it. All 14 symbols return `ok`: `Crypto.{BTC,ETH,BNB,SOL,XRP,DOGE,USDT,USDC}/USD`, `Metal.{XAU,XAG}/USD`, `FX.EUR/USD`, `Equity.US.{TSLA,VOO,QQQ}/USD`.
- Every range works: 1H at 1-minute bars (60 points), 1D at 5 minutes (288), 1W at 1 hour (168), 1M at 4 hours (180), 1Y at 1 day (365). Stocks, metals and the euro return fewer points because their markets close; the gaps are real.
- The history API looks feeds up by symbol, not by the price ID our token list stores.

## Options considered

### Option A: Chart card only, drawn in our own SVG

A server route fetches history from Pyth Pro with the key and caches it. The card draws the line and area itself in SVG, with scrubbing done by a pointer handler and a hidden data table for screen readers.

Costs about a day. Adds no package. The look and motion follow our theme tokens and the motion rules (transform and opacity only, reduced motion respected), and the landing JS stays well under its 400 KB limit.

### Option B: Chart card using TradingView Lightweight Charts

The same route, with the drawing done by `lightweight-charts`.

It brings candles, crosshairs and axes for free, but adds about 45 KB of JS for a chart we would restyle heavily. Its licence requires a visible TradingView attribution link. It draws on canvas, so its text and lines need separate styling to match our fonts and the dark theme.

### Option C: Chart card plus a full token page

Option A, with the expand button opening `/tokens/[key]`: a big chart, an About section, related tokens and the swap beside it.

Uniswap's page also shows market cap, FDV, volume, pool size and transactions. Market cap and FDV need another data source. Volume and pool size are what TintSwap deliberately hides. A slim page (chart, About, "what stays hidden") would be honest but costs about two more days that slice 2 (live swaps) needs more.

## Decision

Option A, keeping it possible to add a slim token page later.

- **Server route:** `GET /api/history?token=<key>&range=<1H|1D|1W|1M|1Y>`.
  - Only known token keys and ranges are accepted; anything else returns 400.
  - The key never leaves the server.
  - Results are cached per token and range: 30 s for 1H, 2 min for 1D, 10 min for 1W, 30 min for 1M and 6 h for 1Y. This keeps us far below any rate limit.
  - A failed upstream call returns 502 with no made-up points.
- **Symbols:** `config/tokens.ts` in the web app gets a `chartSymbol` for each token. A test checks that every token has one.
- **Which token is shown:** the Sell token. If it is a $1 coin (USDT, USDC), the Buy token is shown instead. If both are $1 coins, the card shows the real USDT/USD line, which stays near $1.
- **Card:**
  - It opens and closes from a chart button beside settings, and the choice is remembered (`usePreference`).
  - On screens `lg` and wider it slides in to the left of the swap card (a transform and opacity transition). Below `lg` the button is hidden, as the card would push the swap below the fold.
  - It shows the token logo with the chain badge, the name, the price in the local currency (USD or EUR, as today), and the change in amount and percent over the range.
  - The line is drawn in `success` or `danger` colours depending on direction, over a soft area fill.
  - Hovering or dragging scrubs: the price, change and time follow the pointer, and the line after the pointer fades.
  - The range pills are 1H, 1D, 1W, 1M and 1Y.
  - States: skeleton while loading, a plain message plus a retry button on error, and a quiet message when the range has no points.
- **Data access:** the data hook (`usePriceHistory`) uses TanStack Query.
- **Accessibility:** the chart has a text summary ("Bitcoin rose 2.4% in the last day") and an `sr-only` table of points. Range pills are a radio group. Scrubbing also works with the arrow keys.
- **No expand button for now.** If the token page is approved later, it goes where Uniswap puts it.

## Diagram

```
Browser                         TintSwap server                      Pyth Pro
───────                         ───────────────                      ────────
PriceChart (card)
  └─ usePriceHistory(token, range)
        │  GET /api/history?token=BTC&range=1D
        └──────────────────────► route.ts
                                   ├─ check token + range against allow-lists
                                   ├─ cache hit? → return points
                                   └─ fetch /v1/fixed_rate@200ms/history
                                        ?symbol=Crypto.BTC/USD&resolution=5
                                        Authorization: Bearer PYTH_API_KEY ──► UDF bars
                                   ◄──────────────────────────────────────────┘
                                   └─ { points: [[t, close], …] }
        ◄──────────────────────────┘
  └─ SVG line + area, scrub, range pills
```

## Consequences

- **Gains:**
  - The swap screen gains a real, live price chart for every token, with no mock data.
  - It is visible polish for judges and the pitch video.
- **Costs:**
  - TintSwap depends on Pyth Pro for charts. If Pyth Pro is down, the chart shows its error state; the swap keeps working, as live prices come from Hermes, a separate service.
  - The server makes a small number of extra Pyth requests, bounded by the cache.
- **Must stay true:** the chart only shows public market prices. It never shows TintSwap pool volume, pool size or trades. That keeps the confidentiality story intact and gets its own test.
- **Packages:** none added or removed.
- **Environment:** no new variables. `PYTH_API_KEY` is already set in `.env.local` and must be set on Vercel for staging and production.

## Verification

- **Route tests (Vitest, `fetch` mocked):**
  - rejects unknown tokens and ranges;
  - sends the bearer key;
  - maps each range to its resolution and window;
  - turns UDF into points;
  - returns 502 on an upstream error;
  - never includes the key in the response.
- **Hook and card tests:**
  - loading, error with retry, empty and filled states;
  - the $1-coin fallback rule;
  - the up and down colours;
  - keyboard scrubbing;
  - the remembered open or closed state.
- **Token config test:** every token has a `chartSymbol`.
- **Manual:** in the running app, every range for BTC, XAU, TSLA and EUR in light and dark, checked against Pyth's own prices. Reduced motion checked.
- **Preflight:** `pnpm preflight` clean, landing JS still under 400 KB.
