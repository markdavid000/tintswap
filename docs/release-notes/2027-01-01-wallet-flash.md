---
date: 2027-01-01
branch: fix/wallet-flash
base: dev
scenario-impact: none
---

# No more "Connect wallet" flash when a page reloads

Reloading any page with a wallet or the test account connected used to show "Connect" for a moment before the address came back. Now the header, the portfolio, privacy, sharing, proofs and order lists show a soft placeholder until the wallet is known, and only ask you to connect when there really is no wallet.

## Changes

- `src/lib/wallet-session.ts` tracks the first wallet reconnect after a page load. It is registered on the app's wagmi config in `src/app/providers.tsx`.
- `src/hooks/use-wallet-checking.ts` says the wallet is still being checked until that first reconnect has finished, or while wagmi connects or reconnects. The server render and the first client render count as checking too.
- `useWallet` returns `loading` while the wallet is being checked, instead of `disconnected` in the gap before wagmi starts to reconnect. This covers browser wallets and the test account.
- Shared placeholders in `src/components/shared/wallet-checking.tsx`: a pill for the header (same height as the address pill), a panel for page bodies and a pulsing label for main buttons. Each is announced as "Checking your wallet…".
- Portfolio frame: while the wallet is checked it shows a placeholder avatar and address, the tabs, and a placeholder panel.
- Privacy, sharing and proofs pages show the placeholder instead of the connect notice while the wallet is checked. Proofs also keeps a placeholder where its tabs go.
- Swap, shield, send, limit order, scheduled buy, proof and sharing buttons get a `checking-wallet` state (disabled, pulsing) instead of showing "Connect".
- Open limit orders and active plans lists stay loading while the wallet is checked, instead of saying "connect to see".

## Removed

- The old "holds the page while the wallet reconnects" portfolio frame test, replaced by a stricter one.
- The `connect` fallback for the wallet's loading state in every button model listed above.

## Verification

- Red first: new tests for `useWallet` (loading before wagmi reconnects), the portfolio frame, the header wallet menu, privacy, sharing and proofs pages, the swap, shield and send cards, the order form button, the shared-with-you button and the order lists all failed on `dev`, then pass.
- `src/lib/wallet-session.test.ts` runs a real wagmi config with the mock connector: not settled before the first reconnect, settled after it finds no wallet or brings one back, stays settled when someone connects later.
- Browser check (headless Chromium, local dev server, test account connected, DOM watched from the first byte on each reload): on `dev`, "Connect" showed first on /portfolio/overview, /portfolio/tokens, /privacy, /sharing, /proofs, /limit and /swap. With this change none of them ever showed "Connect"; they go from the placeholder straight to the address. With no wallet, each page goes from the placeholder to "Connect".
- Placeholders were checked at 375px and 1280px in light mode. Dark mode uses the same theme tokens and was not checked in a screenshot.
