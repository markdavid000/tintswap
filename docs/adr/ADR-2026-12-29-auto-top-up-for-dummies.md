# Automatic top-ups and a separate owner wallet, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-29-auto-top-up.md](ADR-2026-12-29-auto-top-up.md)

## What is the problem?

Two things in TintSwap slowly run out of test BNB:

- **The faucet's fee top-up,** which gives each new user a tiny amount so they can pay network fees.
- **The pool's BNB,** which people receive when they swap into BNB.

Today someone would have to notice they're low and refill them by hand. The owner doesn't want to keep checking.

## What are we doing about it?

The owner keeps claiming free test BNB into one wallet, as now. Every hour, a small automatic job run by GitHub checks the faucet. If it's running low, the job refills it from that wallet. Once a week, early on Monday (UTC), it also adds a small amount to the pool's BNB.

The pool's BNB balance is hidden, even from us, because hiding amounts is the whole point of TintSwap. So it can't be checked; it gets a small regular top-up instead.

For safety, we split the jobs between two wallets:

- **The funding wallet** (today's deployer): only holds test BNB for refills. Its key is stored with GitHub so the job can use it.
- **A new owner wallet:** controls TintSwap (upgrades, pausing, minting test tokens). Its key stays only on the owner's Mac.

If the funding wallet's key ever leaked, the worst outcome is losing some free test BNB. Nobody could take over TintSwap.

If the faucet is ever empty anyway, the app says so plainly and offers a button to the official BNB Chain faucet, instead of showing an error.

## What changes for people?

- **The owner:** claims test BNB into the same wallet as always, and doesn't need to watch balances.
- **Users:** almost always get their fee top-up. When they can't, they're shown exactly where to go.

It costs nothing to run, plus a few one-off transactions to move ownership to the new wallet.

## What could go wrong?

- **Late or paused runs.** GitHub's timer can run late. It also pauses if the project sees no activity for 60 days. The app's fallback message covers both cases.
- **The funding wallet runs dry.** Refills stop until the owner claims more test BNB.
- **Moving ownership is permanent,** so the script reads the new owner's address straight from the owner's own wallet, never typed by hand. It then checks every contract before finishing.
