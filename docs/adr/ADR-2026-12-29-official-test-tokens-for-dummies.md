# Hidden versions of BNB Chain's test tokens, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-29-official-test-tokens.md](ADR-2026-12-29-official-test-tokens.md)

## What is the problem?

BNB Chain's official test faucet gives developers free test USDT, USDC, Bitcoin, Ether, DAI, BUSD and XRP. Many teams already use them in their own projects. But nobody can make them private: there's no hidden version of any of them. TintSwap's own tokens are private, but a team whose project uses the official tokens can't swap ours in.

## What are we doing about it?

We give each of those 7 tokens a hidden twin, using the same proven, audited building block we already use for our own tokens. Anyone holding the official tokens can come to TintSwap, make them hidden, send them to someone without the amount showing, and turn them back whenever they want.

## What changes for people?

- On the Shield and Send screens, a second group, "BNB Chain", appears next to our own tokens.
- If you don't have any of a token yet, a link takes you to the official BNB Chain faucet.
- These tokens can't be swapped on TintSwap. Swapping needs a large supply in the pool, and we can't create these tokens. The app says so plainly rather than hiding them.
- Setting it up costs about 0.02 free test BNB, paid from the owner wallet.

## What could go wrong?

If BNB Chain ever replaced one of its test tokens with a new one, its hidden twin would stop matching. The developers page shows which official token each twin is made from, so it's easy to spot and redeploy.
