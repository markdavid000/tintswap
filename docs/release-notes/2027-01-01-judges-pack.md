---
date: 2027-01-01
branch: feat/judges-pack
base: dev
scenario-impact: new /start page and a share warning dialog; no contract or deployment change
---

# A 60 second start, a clear sharing warning and proof that every swap looks the same

First visitors and judges get a four step quick start at `/start`. Sharing now says plainly, before you confirm, that the other wallet can reveal everything you can, not only balances. How it works shows the public trace of a buy, a sell and a refund side by side, backed by a new contract test.

## Changes

- `/start` ("Try TintSwap in 60 seconds"), new `start` feature: 1) Try without a wallet (starts the test account in one press) or Connect a wallet (the usual dialog), with a placeholder while the wallet is checked, a switch button on the wrong network and a connected line once done; 2) `/faucet`; 3) `/swap`; 4) `/privacy`; then links to How it works and Developers. "Start in 60s" added to the footer and the side menu.
- Sharing: pressing "Share my balances" opens a "Before you share" dialog: for the chosen time the wallet can reveal your balances, orders, scheduled buys and swap results; it can never move your tokens; removing access stops new reveals but can't undo what they already saw. The share happens only from "Share everything for …". The info button says the same.
- How it works, Learn more, "Check it yourself": a table of three swaps (USDT to BTC, BTC to USDT, refund) with the same pool event, tokens in and out, amount handles and log entries, and gas 4,438,880 / 4,438,892 / 4,438,949 on the local FHEVM mock; where the numbers come from sits behind an info button. Steps to compare two swaps on BscScan and a link to the pool's BscScan page.
- Contracts test `pool.test.ts`, "TintSwapPool public trace": a buy, a sell and a refund produce receipts with identical log sequences (emitter, event signature, topic count, data size), identical `Swapped` arguments, the same four `ConfidentialTransfer`s in the same token order, and gas within 1,000. The refund is checked by the balance staying the same.
- `explorerAddressUrl` in `config/chain.ts`.
- README rewritten for judges: features, who can see what per feature, architecture, addresses (with the pending rollout noted), running locally, tests, CI and security, honest limits, mainnet checklist.
- `docs/submission/2027-01-14-hackquest.md`: HackQuest checklist, form text, X post draft and a timed video outline.

## Removed

- The old one paragraph "Check it yourself" text (`checkBody`).

## Verification

- Vitest: start page (order, links, test account in one press, wallet dialog, loading placeholder without connect buttons, connected, wrong network), sharing (warning dialog content, cancel does not share, confirm shares, info text), how it works (trace table cells, identical rows, source behind the info button, BscScan link), footer and side menu links.
- Hardhat: the new trace test passes with the rest of `pool.test.ts`.
