---
date: 2026-12-30
branch: feat/landing-scroll
base: dev
scenario-impact: none
---

# The home page continues as you scroll

Below the hero and its swap card, the home page now tells the story in a few calm, visual sections, then invites you to start.

## Changes

- Five sections under the hero (`LandingSections`, Server Components): hidden swaps with an illustration and a link to `/swap`; a feature grid (Shield, Send privately, Limit orders, Scheduled buys, Prove a balance, Share with an accountant) linking to each page; "Who sees what" (your amount against a blurred one) linking to `/how-it-works`; "Built on Zama and BNB Chain" (text only) linking to `/developers`; a closing card with "Start swapping" and "Try it free".
- Four abstract illustrations, each in a light and a dark version, in `apps/web/public/landing/` (WebP, 9 to 23 KB each), shown with `next/image` and marked decorative.
- Scroll reveal in CSS only (`reveal` utility with `animation-timeline: view()`), applied only when the browser supports it and the visitor has not asked for reduced motion. No new client JavaScript.
- Three new outline icons in `icons.tsx`: `ClockIcon`, `ShieldCheckIcon`, `DocumentIcon`.

## Verification

- `pnpm preflight`: all gates pass; 636 web tests pass; landing first-load JavaScript 427 KB gzipped (limit 450 KB).
- Checked on the local server at desktop width and at 375px, in light and dark mode; reveal confirmed off under reduced motion.
