# Our own signed prices, copied from Chainlink, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2027-01-02-signed-prices.md](ADR-2027-01-02-signed-prices.md)

## What is the problem?

TintSwap needs a live price for every token to show values and to trade fairly. Until now those prices came from Pyth, a price service. On 2 January 2027 Pyth stopped giving free access: our free account can no longer get prices, and Pyth wants a paid plan we have no budget for. Since then the app shows no prices, and every swap, scheduled buy and limit order fails.

## What are we doing about it?

Chainlink, the best known price network, publishes prices for almost all our tokens on BNB Chain's real network, and anyone can read them there for free. Our server will read those prices every couple of seconds, put TintSwap's own stamp on them (a digital signature only our server can make), and hand them to the app. When someone trades, the stamped price goes along with the trade, and our price contract on the test network checks the stamp, checks that the price is only seconds old, and refuses a price that jumps too far at once. Everything else about trading, including keeping your buy or sell hidden, stays the same.

Two tokens need a choice. There is no Chainlink price for VOO (an S&P 500 fund), so we propose pricing it from SPY, the best known S&P 500 fund, and saying so on the developers page. BUSD stays fixed at one dollar, as it is today.

## What changes for people?

- Prices come back on every page and trading works again, at no cost to the project.
- Each trade pays a small safety margin on top of the usual fee, between 0.1% and 0.5% depending on the token (smallest for Bitcoin, Ether and BNB, largest for stocks). It covers the small moves Chainlink lets pass before it publishes a new price, and the quote shows it.
- Stocks and funds (Tesla, S&P 500, Nasdaq 100) can only be traded while the New York stock market is open. Gold, silver and the euro pause at weekends. The app says "Market closed" instead of showing an old price.
- The owner runs a few upgrade steps once, in a set order. Nobody's money moves.

## What could go wrong?

The main risk is trust. Today a large price network vouches for each price; after this change, our own server does. If someone stole the server's signing key, they could push false prices and take tokens from the pools. We limit that: the key lives only on the server and is never shown or logged, prices cannot jump more than a few percent in one step, the owner can swap the key or pause trading at once, and on the test network the pools only hold test tokens. This is fine for testing and the hackathon, but not for real money: before going live, TintSwap must move to a real, paid price network.

The free price readers we rely on could also go down. We use four of them, switching automatically, and if all fail the app says "Price unavailable" rather than guessing.
