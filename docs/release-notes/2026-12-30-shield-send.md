---
date: 2026-12-30
branch: feat/shield
base: dev
scenario-impact: none
---

# Shield, unshield and send hidden tokens, with a full activity page

You can now turn visible tokens into hidden ones and back, send hidden tokens to any wallet without showing the amount, and see everything you did on its own page.

## Changes

- Shield page (`/shield`): Shield lists the visible tokens with visible balances; Unshield lists the hidden tokens with hidden balances and the reveal prompt. BNB shields from plain BNB (BnbShield) and unshields back to plain BNB (WBNB withdraw). A waiting unshield shows "Finish unshield". Uses the Zama SDK's `useShield`, `useUnshield`, `usePendingUnshield` and `useResumeUnshield`; the amount that came out is read from `UnwrapFinalized`.
- Send page (`/send`): own layout with the wallet address first, then the amount, and a "Who sees the amount" card. Uses `useConfidentialTransfer`. Refuses your own wallet and malformed addresses on the button.
- Menu: Trade (hover list with Swap), Shield, Send, Faucet. The card tabs are gone. The wallet panel's Send button works and a Shield button sits next to Receive.
- Activity: shields, unshields and sends are recorded with their amounts (sends also with the recipient). The wallet panel shows the latest five with "See all", which opens `/activity` with filters and day groups. Activity icons are smaller.
- Token picker takes a `side`: visible lists read every visible balance in one multicall (`usePublicBalances`).
- A wallet cancel inside the Zama SDK (`SigningRejectedError`) now shows as cancelled, not failed.
- Contracts exports: `bnbShieldAbi`, `wbnbAbi` and the BNB shield address.

## Removed

- The Swap | Shield card tabs and the wallet panel's "Soon" label on Send.

## Verification

- `pnpm preflight`: 238 web tests pass, build and smoke test pass.
- Pages load on the local server and were checked in a browser with a connected wallet (Shield list and balances). Not checked by me with a wallet: a real shield, unshield and send.
