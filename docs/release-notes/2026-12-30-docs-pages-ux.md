---
date: 2026-12-30
branch: feat/docs-pages-ux
base: dev
scenario-impact: none
---

# Simpler How it works page and a cleaner Developers page

How it works now explains TintSwap in four short steps with a who-sees-what table you can read at a glance, and the Developers page shows coloured code and addresses that always fit on one line.

## Changes

- How it works (`/how-it-works`): four-step visual flow (Get tokens, Shield, Swap or send privately, Unshield) with one sentence each; "One swap, two views" tiles (what you see against what everyone else sees); a compact who-sees-what table with eye icons and a legend; the step details, how the hiding works, honest limits and "Check it yourself" moved into closed Learn more sections. The swap diagram is redrawn vertically so it stays readable on a phone. The recipient column no longer shows less than "Everyone" for public facts.
- Developers (`/developers`): the page is a Server Component; only the copy buttons and the two switches run in the browser. Code examples are coloured like an editor by a small local tokenizer (`lib/highlight.ts`) rendered on the server, with line numbers, a language label and a copy button. Colours are theme tokens (`--code-*` in `globals.css`) for light and dark mode, all at WCAG AA contrast on the code background. The three examples sit behind a Balance / Swap / Faucet switch, and TintSwap and BNB Chain tokens behind their own switch when the BNB Chain pool is deployed.
- Every contract and token address shows on one line, shortened in the middle, with copy and BscScan buttons and the full address in the tooltip and for screen readers. The token table fits a 375px screen (price column from tablet width up).
- Contract cards get an icon; an in-page menu jumps to each section; intro lines, leads and notes are 15px on phones and 16px from tablet width up.

## Removed

- The old How it works sections (Hidden and public lists, step-by-step cards, the "Where your amount lives" diagram, the long FHE and limits sections on the open page) and the page's contents bar.
- `useCopy`'s shared copied id: each copy button now tracks its own state.

## Verification

- `pnpm preflight` (see the PR for the result).
- Checked in a browser at desktop width in light and dark mode, and at 375px with headless Chromium (no horizontal page scroll on either page).
