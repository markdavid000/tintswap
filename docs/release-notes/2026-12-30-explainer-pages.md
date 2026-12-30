---
date: 2026-12-30
branch: feat/explainer-pages
base: dev
scenario-impact: none
---

# How it works and Developers pages, and a site footer

Judges, users and builders can now read exactly what TintSwap hides and what it cannot, and find every address and the calls needed to build on it.

## Changes

- How it works (`/how-it-works`, `features/how-it-works`): hidden and public lists, step by step flows for free tokens, shield, swap, send and unshield, a "who can see what" table, what Zama FHE does in plain terms, and an honest limits section (using TintSwap, the pair, shield and unshield amounts, timing, send addresses, testnet only). Two inline SVG diagrams drawn with the theme tokens, so they follow light and dark mode. Every claim was checked against `TintSwapPool`, `TintFaucet`, `BnbShield`, OpenZeppelin's `ERC7984ERC20Wrapper` and the web hooks.
- Developers (`/developers`, `features/developers`): the four contract addresses from `bscTestnetDeployment` with copy buttons and BscScan links, every token's visible and hidden address with its price source (fixed $1 or Pyth Pro feed id), code for reading a hidden balance with the Zama React SDK, the swap call shape and the faucet, the Pyth Pro price feed with its 60 second limit and the 0.3% fee, and a link to the GitHub repository.
- Site footer (`components/layout/app-footer.tsx`) in the app layout with How it works, Developers and GitHub.
- `siteConfig.repoUrl` holds the repository link. The smoke test also opens both new pages.
- `copy:check` already skips `features/developers` and `features/how-it-works`, as Directive 9 allows; no change was needed.

## Removed

- Nothing.

## Verification

- `pnpm preflight` passes.
- Both pages were requested from the local dev server and rendered. Not checked by me in a browser: the browser tool could not reach the local server, so the layout, the diagrams in dark mode and phone width are unverified by eye.
