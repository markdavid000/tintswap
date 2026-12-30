# Swapping BNB Chain's test tokens, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-30-bnb-chain-pool.md](ADR-2026-12-30-bnb-chain-pool.md)

## What is the problem?

We already decided to give BNB Chain's official test tokens (USDT, USDC, Bitcoin, Ether, DAI, BUSD, XRP) hidden versions so people can hide and send them. But they couldn't be swapped, which is the main thing TintSwap does. People who already hold those tokens would want to trade them privately too.

## What are we doing about it?

We set up a second, separate pool just for BNB Chain's tokens, using exactly the same swap machinery as our own. Our free faucet tokens can't get into it, so nobody can claim free tokens and empty out the official ones.

## What changes for people?

- There is still one swap screen. When you choose a token, the list has two sections: "TintSwap tokens" and "BNB Chain tokens", which carry a BNB Chain badge.
- You swap within one section. Pick a BNB Chain token and the list only offers other BNB Chain tokens; the app quietly uses the right pool.
- Each BNB Chain token has a per-swap limit shown on screen, such as "Up to 20 BNB Chain USDT per swap", because this pool holds much less than ours.
- If the pool can't cover a swap, nothing is lost: your tokens come straight back, and the app says so.
- Swapping visible tokens works too. The app hides them, swaps, and makes them visible again in one go, but those amounts show on the way in and out.

## What could go wrong?

The pool starts small, since we can only collect a little from the official faucet each day. Bigger swaps will be refused until it grows from people swapping both ways. Big trading stays on TintSwap's own tokens, where the pool is deep.
