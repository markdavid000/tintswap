# One wallet confirmation per action, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2027-01-01-one-confirmation.md](ADR-2027-01-01-one-confirmation.md)

## What is the problem?

The first time someone swaps, places a limit order, sets up a scheduled buy or shields a token, their wallet pops up several times in a row: once to let TintSwap move each token, then once more for the action itself. A first swap is three pop-ups; swapping from a visible balance is seven. Every extra pop-up is a moment where people give up or get confused.

## What are we doing about it?

Newer wallets, MetaMask included, can bundle several steps into one approval and run them together, all or nothing. Before each action the app asks the wallet whether it can do that on BNB Chain testnet. If it can, the permission steps and the action go in one bundle and the user confirms once. If it cannot, the app works exactly as it does today, one pop-up per step. The permission to move a token still lasts a year, so it is only needed the first time.

## What changes for people?

With a wallet that supports bundling, first actions take one confirmation (swapping from a visible balance takes three, because getting the visible tokens back out has to wait for a reveal). The first time, MetaMask may ask to turn the account into a "smart account"; we will explain what that means on screen and offer a "confirm step by step" choice for anyone who would rather not. Nothing changes in the contracts and no money moves. It is app work only, about a few days including tests, and costs nothing extra.

## What could go wrong?

MetaMask's own documents disagree about whether bundling is switched on for BNB Chain testnet, so we check the wallet's answer live and never assume. If it is not switched on yet, people simply keep today's step-by-step flow. Some people may not want the smart account upgrade; they can decline and use step by step. Tests cover both paths, and we will count the pop-ups by hand on testnet before release.
