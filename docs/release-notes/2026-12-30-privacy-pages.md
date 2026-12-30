---
date: 2026-12-30
branch: feat/privacy-pages
base: dev
scenario-impact: none
---

# See what others see, and share your balances with someone you trust

Two new pages under a new Privacy menu: one shows your balances next to what the rest of the world can look up, and one lets you give a wallet (an accountant, say) the right to see your hidden balances, or read the balances someone shared with you.

## Changes

- What others see (`/privacy`): for each hidden token you hold, your revealed balance (or Reveal) beside the stored code anyone can read from `confidentialBalanceOf`, shortened. "Your public record" lists your recent activity as the public sees it: swaps and sends show no amount, shields, unshields, claims and test BNB show theirs. A fixed "Who can see what" table covers balances, swap amounts and direction, swap tokens, send amount and recipient, shield and unshield amounts and free token claims, for you, the person you send to, everyone else and people you share with.
- Sharing (`/sharing`): "People you share with" grants access to every hidden token at once (`useDelegateDecryption(WILDCARD_CONTRACT)`) for 1 day, 30 days or 1 year, lists the wallets you shared with from this browser with their end date (`useDelegationStatus`) and removes access (`useRevokeDelegation`). "Shared with you" checks access from another wallet and reveals its balances through `useDelegatedDecryptValues`.
- Zama sharing errors (own wallet, cooldown, not found, ended, end date too soon, unchanged end date, not entitled) map to plain sentences in `errorCopy.sharingRefusals`.
- Menu: a Privacy hover list with "What others see" and "Sharing". Every hover list now opens centered under its trigger.
- New shared hook `useBalanceCodes(account)`; `ActivityRow` takes an optional `detail`.

## Removed

- The Trade-only menu component, replaced by one `NavMenu` used for Trade and Privacy.

## Verification

- `pnpm preflight` passes. New tests cover the page states (connect, wrong network, loading, error, empty), the code and reveal side by side, the public record hiding swap and send amounts, the table cells, granting for each duration, removing, error copy, and reading a client only while access is active.
- Not checked with a wallet on BSC testnet: a real grant, revoke and delegated reveal.
