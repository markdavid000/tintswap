# Try without a wallet, see what others see, share with an accountant, statements, scheduled buys, balance proofs and limit orders

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-30-privacy-tools.md](ADR-2026-12-30-privacy-tools.md)

## What is the problem?

TintSwap's hidden swaps work, and Shield, Unshield and Send are coming next. But the best rival projects in the hackathon do things we don't:

- they let people try without installing a wallet;
- they show on screen what strangers can and can't see;
- they let you give an accountant read-only access;
- they let you download your own records;
- they offer scheduled buys, proofs about a balance without showing it, and hidden limit orders.

Zama's judges score how clearly a project shows who can see what, and how easy hidden money is to use. Right now we explain neither on screen.

## What are we doing about it?

After Shield, Unshield and Send, we add seven tools. The first four run in the browser on what we already have. The last three need new contracts. None of them costs money.

1. **Try without a wallet.** One button creates a test account inside your browser and gives it free test BNB from our own drip. You can claim tokens, swap and reveal without any pop-ups. It only works on the test network, and the app labels it clearly. It can be forgotten, and its test tokens go with it.
2. **What others see.** A page with your real balances on one side and the scrambled codes strangers see on the other. Below it are your public record and a simple table of who can see what.
3. **Accountant access.** Type someone's address and pick how long (a day, a month or a year). They can then read your balances but can never move anything, and you can remove them at any time. Accountants have a tab to read their clients.
4. **Download statement.** A file of your own history, made on your device and never uploaded.
5. **Scheduled buys.** For example, "buy BTC with 20 USDT every week until my 200 USDT is used". How much you put in and how much you buy stay hidden. It runs on its own, and you can stop it and get the rest back.
6. **Prove without showing.** Prove a fact like "I hold at least 1,000 USDT" with a yes or no anyone can check, without showing your balance. You get a link to share.
7. **Limit orders.** For example, "sell my BTC if the price reaches 50,000". Your price and amount stay hidden, and nobody watching can even tell whether it has sold.

Items 5 to 7 need three new contracts, a small upgrade to the swap pool, and an automatic helper that checks plans and orders every 30 minutes.

Recent activity will also list shields, unshields and sends as those screens arrive.

## What changes for people?

- New visitors can try a real hidden swap in under a minute, without a wallet.
- Anyone can see exactly what stays private, which is the heart of the product and of the judging.
- Two new pages, "What others see" and "Sharing", plus new items in the wallet panel.
- Roughly five to six days of work in total after Shield and Send. Nothing to pay for.
- For scheduled buys and limit orders, which tokens and when they run are public. The amounts and prices are not.

## What could go wrong?

- **The automatic helper spends test BNB every time it runs.** Limits on how many plans and orders can be open keep that small, and we measure the real cost before switching it on.
- **The test account's key is kept in the browser.** It's only for test tokens with no value, it refuses to work on the real network, and the app never offers to export it.
- **Many test accounts could use up our free test BNB.** The daily limit we already have stops that. When it runs out, people are pointed to the official BNB Chain faucet as today.
- **Accountant changes need a short wait between them** (a Zama rule). The page shows when the next change is possible instead of failing.
