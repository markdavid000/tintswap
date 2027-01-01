# Hiding which way scheduled buys and limit orders trade, in plain English

- **Status:** Proposed
- **Technical version:** [ADR-2027-01-01-hidden-direction.md](ADR-2027-01-01-hidden-direction.md)

## What is the problem?

When you swap on TintSwap, nobody can tell whether you bought or sold, or how much. Scheduled buys and limit orders hide how much, but anyone can still see which way they go, for example "spending USDT to buy Bitcoin". That's because the money goes in, and comes out, in one token only.

## What are we doing about it?

We use the same trick as the swap. A scheduled buy or limit order takes a hidden amount from both tokens when you create it (one of them is zero), swaps both sides every time (one side zero), and pays you back in both tokens (one of them zero). From outside, every plan and order looks exactly the same whichever way it trades. Even the order the two tokens are written in is fixed, so it gives nothing away.

## What changes for people?

The screens ask the same simple questions. Creating still takes one wallet confirmation; the first time, your wallet may ask to allow each of the two tokens, like the swap does. Only you can see which way your plan or order goes. The runner pays slightly higher network fees per run. The contracts are replaced with new versions; no one has used the old ones yet, so no money moves.

## What could go wrong?

Doing the hidden maths on both sides costs more work per run; tests check it stays within the network's limits. If a wallet sent a non-zero amount on the wrong side by mistake, the contract hands it straight back.
