# Free test BNB with no signing, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-29-gasless-fee-drip.md](ADR-2026-12-29-gasless-fee-drip.md)

## What is the problem?

Every action on the blockchain costs a tiny fee in test BNB. TintSwap gives new users a little test BNB, but asking for it is itself an action, so a completely empty wallet can't ask. The official BNB Chain faucet doesn't have this problem: you type your address, and their server sends the BNB and pays the fee.

## What are we doing about it?

We do the same. TintSwap's server gets a small helper wallet whose only job is to ask our faucet to send BNB to you. You click "Get free test BNB", sign nothing, and 0.005 test BNB arrives. That's enough for about nine "claim all" runs, or dozens of swaps and sends. All the existing limits still apply: once per wallet, only for nearly empty wallets, and at most 50 people a day.

## What changes for people?

- A brand-new tester can go from an empty wallet to claiming tokens without leaving TintSwap.
- The owner creates one more wallet, upgrades the faucet once, and adds the helper wallet's key to Vercel.
- The hourly top-up job keeps the helper wallet's fee money filled, about 0.01 test BNB.

## What could go wrong?

If the helper wallet's key leaked, someone could spend its small fee money and use up the day's 50 handouts. They couldn't take anything else: the helper has no other powers, and the owner can switch it off or replace it with one action. If handouts run out, people see the official faucet link until the next day.
