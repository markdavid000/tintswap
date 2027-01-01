---
date: 2026-12-30
branch: feat/privacy-ux
base: dev
scenario-impact: none
---

# Calmer What others see, Sharing and balance proof pages

The three privacy pages now read at a glance: tabs instead of one long scroll, readable table headings, icons instead of sentences, and short numbers.

## Changes

- What others see (`/privacy`): three tabs, Balances, Activity and Who sees.
  - Balances: You see beside Everyone else sees, with 14px headings over their columns and shortened amounts (full amount on hover).
  - Activity replaces "Your public record". Each recent action shows what you did beside what everyone else sees, as a chip: hidden (eye closed) or public (eye) with the amount.
  - Who sees: a compact eye / eye closed matrix (You, Shared, Everyone) with short row names. Tapping a row opens one line of detail. New rows for limit orders, scheduled buys and balance proofs, matching the contracts.
- Sharing (`/sharing`): tabs You share with / Shared with me. One card, "Share my balances with a wallet" (address, how long, one button), then the list of people you share with and Remove. Copy cut to one note per tab.
- Balance proofs (`/proofs`): tabs New proof / My proofs. After creating, the form is replaced by a status card with the live answer, a big Copy link button, Open and Make another.
- Proof page (`/proof/<id>`): a large yes, no or waiting answer with icon ("Yes, held at least 1K USDT"), the facts with the exact amount, and a one-line trust note.
- Shared: `formatCompact(amount, decimals)` in `lib/amount.ts` (1.23M, 0.0000123, 12.35), and `InfoNote` in `components/shared/` (15px on phones, 16px on larger screens). `activityTitle` and `timeAgo` are now exported from the activity row.

## Removed

- The "Your public record" section and its `publicDetail` helper (replaced by `publicView`), the "The person you send to" column, and unused proof copy keys.

## Verification

- `pnpm preflight`: 558 web tests pass, build and smoke test pass.
- Checked in a browser at phone width (375px) in light and dark mode, signed out: the three privacy tabs, the proofs form and a missing proof link. Not checked with a wallet: the connected Balances and Activity tabs, the Sharing flows, a created proof and a real proof page.
