# TintSwap's building blocks, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-26-contracts.md](ADR-2026-12-26-contracts.md)

## What is the problem?

Right now, the BNB test network has only one private token, a test USDC made by Zama. Teams building private apps have nothing else to use, and there is nowhere to trade privately.

## What are we doing about it?

- **Test tokens.** Only USDC already has a private version on this network, so we reuse it. We create free test versions of USDT, Bitcoin, Ether, gold, nine popular stocks and two index funds, and make private versions of all of them and of the network's test BNB. Names carry a "t" so nobody mistakes them for the real thing. None of them is worth real money.
- **Real icons.** USDT, USDC, BTC, ETH and BNB show their familiar logos, from a free public collection, stored in our app so they always load. Private versions show the same logo with our tint badge. Stocks show their ticker on a coloured tile, not company logos.
- **Faucet.** Anyone can claim free test tokens once a day, and can take them already private in one click. New users with no test BNB for fees can claim a small amount right in TintSwap.
- **Shield and unshield.** Turn any token into its private version and back.
- **Swap.** Trade between private tokens at real market prices: crypto and gold from Chainlink, stocks from Pyth. Everyone can see that you swapped and which tokens; nobody but you can see how much.
- **Send.** Send private tokens to anyone. They can see the amount; nobody else can.
- **Token list.** One public file lists every token with its icon, so other apps and wallets show them properly.

## What changes for people?

A new visitor can claim private test tokens, swap them and send them within a minute, and every token looks like the real one they know.

## What could go wrong?

We rely on a very new Zama release that supports BNB Chain, so the first job is a quick test that everything builds together. Test-network prices can pause; when they do, swaps for that pair stop instead of using an old price. If the pool runs short of a token, the swap gives your tokens back instead of failing.

## Update: what can be fixed later

Everything we write can be fixed or improved later without changing its address: the faucet, the swap, the prices, the BNB helper and the test tokens. The private versions of the tokens use OpenZeppelin's checked code exactly as published, so they stay as they are. Contracts owned by others, like Zama's test USDC and the price feeds, are used as they are.

## Update: nobody can tell if you bought or sold

Before, anyone could see you swapped dollars for Tesla, just not how much. Now every swap on a pair looks the same from outside, whether you bought or sold. You also set the least you're willing to get back, and that limit is hidden too. If the price moves past it, nothing happens and you keep your tokens. New users can also claim every test token in one go.

## Update: every swap uses a live price

Before, some prices could be hours or even days old, and a clever trader could use an old price to take money from the pool. Now every swap brings its own live price, never more than a minute old, and refuses a price the price service itself is unsure about. Bitcoin, Ether and BNB trade at any time. Stocks and gold pause when their markets close, like real markets, and the app says when they open again.
