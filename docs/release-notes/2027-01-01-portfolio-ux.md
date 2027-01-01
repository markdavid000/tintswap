---
date: 2027-01-01
branch: feat/portfolio-ux
base: dev
scenario-impact: none
---

# Portfolio: recent activity fixed, tidy tables, short numbers and pages of activity

The Overview's "Recent activity" now shows what the Activity tab shows, including moves made in other wallets and apps. The Tokens and Activity tables have readable headings that sit above their columns, long numbers are shortened (full value on hover), and Activity shows 10 entries a page.

## Changes

- Fix: Overview "Recent activity" read only TintSwap's own entries (events from the last two days plus entries saved in the browser), while the Activity tab also merges the full wallet history from `/api/wallet-history`. The Activity feature now exports `LatestActivity`, built on the same merged list (`useActivityLines`) as the Activity page; the Overview route passes it into `PortfolioOverview` as a slot. Rows open the same details window.
- Tokens: one real `<table>` for held tokens and the "Tokens you don't hold" group (a toggle row inside the same table), so every heading sits above its column; headings `text-sm font-semibold`, same padding and alignment as the cells, numbers right aligned, fixed row height. One "Reveal" banner above the table instead of a button inside the heading.
- "Allocation" is now "Share": a small bar plus a short percentage (for example "62.5%"), with the tooltip "Share of your total".
- `formatCompact(amount, decimals)` and `formatCompactMoney(value, decimals, symbol)` in `src/lib/amount.ts`: balances, prices and values in Tokens, Top tokens, the total and the Activity amounts are shortened (1.23M, 1.23K, 12.35, 0.0000123), with the full value in the `title`. `formatCompact` is the same code as in PR #33 so both branches merge cleanly.
- Activity: headings `text-sm font-semibold`, the time and row text at normal size, one grid for the heading and the rows. Pages of 10 with Previous, page numbers (with … for long lists) and Next; "Page 2 of 5" on phones. Filters and search go back to page 1; the statement still covers every filtered entry, and the count shows the filtered total.
- Info notes: a shared `InfoNote` (15px on phones, 16px on desktop) for the Activity "may be incomplete" note and the Overview hidden balances note; failure, empty and receive texts raised to the same size.

## Removed

- `src/features/portfolio/components/recent-activity.tsx` and the Overview's own `useRecentActivity` read.
- The "Allocation" column name and the reveal button inside the Tokens heading.

## Verification

- New tests: `formatCompact` and `formatCompactMoney`; the Overview route (`/portfolio` and `/portfolio/overview`) shows a wallet history entry in Recent activity (red before the fix, green after); `LatestActivity` states; Activity pages (10 a page, controls, reset on filter and search, statement covers all filtered entries); heading and column alignment for both tables; compact balances with full value in the tooltip.
- `pnpm preflight` passes.
- Not checked in a browser with a connected wallet: the Portfolio needs a wallet or the in-browser test account, and I did not create one.
