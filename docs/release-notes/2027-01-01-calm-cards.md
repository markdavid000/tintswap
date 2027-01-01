---
date: 2027-01-01
branch: feat/calm-cards
base: dev
scenario-impact: none
---

# Calmer cards: notes behind info buttons, smooth accordions, full developer addresses

Cards now look like the swap card: just the card, with no note text under or inside it. The few notes that matter sit behind a small info button at the right end of the card or section heading, shown on hover and on tap.

## Changes

- Shared `InfoTip` (`components/shared/info-tip.tsx`, `hooks/use-hover-open.ts`): an info button that opens a popover on hover, tap, click or keyboard.
- Notes moved into an `InfoTip`: Swap (from visible), Shield, Send (who sees), Faucet (hidden or visible), Portfolio total ("hidden balances are not counted"), Receive (wallet panel and portfolio dialog), What others see (Balances, Activity, Who sees), Sharing, Balance proofs (form and shared proof page), Activity ("may be incomplete"), How it works (two views, who sees what), Developers (section notes).
- Notes removed as not needed: Send note under the card, empty "add their address" help, shared-with-you "confirm once" note, proofs "coming soon" help, the extra hidden balances line on Portfolio tokens (now the same "Hidden balances · Reveal" chip as Overview). The guest account note is shorter.
- What others see, Who sees: the card has a header row with "Who can see what", the info button and a "Manage sharing" button with a new `UsersIcon`.
- Smooth open and close: shared `Collapse` (`components/shared/collapse.tsx`, grid rows 0fr to 1fr with a fade, `data-state`, `inert` when closed) for the Who sees rows and How it works "Learn more" topics. Portfolio "Tokens you don't hold" rows fade and slide with `data-state` and discrete display transitions. Popovers, dialogs and the side menu already animate. All honour reduced motion.
- How it works: all four step icons use the same dark round background.
- Developers: every address is shown in full on one line in monospace; it scrolls sideways inside its card on narrow screens. The token tables show both addresses stacked in one Addresses column, and mark BNB Chain BUSD and XRP "No supply yet".
- Tokens: `NO_SUPPLY_YET` in `config/tokens.ts` (BSC_BUSD, BSC_XRP) and `listedTokens`. Token pickers (swap, shield, send, proofs, orders) and Portfolio use `listedTokens`.

## Removed

- `InfoNote` and its test (no users left; the orders feature on dev does not import it).

## Verification

- `pnpm preflight`.
- New tests: InfoTip, Collapse, note behind info buttons (shield, swap, faucet, portfolio, privacy, sharing, proofs, activity, developers), data-state transitions (who sees, learn more, tokens you don't hold), full no-wrap developer addresses, hidden official tokens (config, picker, swap, developers).
