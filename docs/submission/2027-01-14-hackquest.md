---
date: 2027-01-14
event: BNB Privacy Hackathon (HackQuest), Zama track "Confidential Onchain Finance"
deadline: 2027-01-15 23:59 UTC (aim to submit 2027-01-14)
---

# HackQuest submission

Nothing in this file has been posted anywhere. The owner submits and posts.

## What HackQuest asks for

Read from the hackathon page on 2027-01-01 (https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon). The form itself needs a HackQuest login and was not opened, so field names on the form may differ slightly.

Every submission:

- [ ] Project codebase: https://github.com/markdavid000/tintswap (make sure the repository is public and `main` holds the submitted version)
- [ ] App website: https://tintswap.vercel.app
- [ ] X post introducing the product (draft below)
- [ ] Video pitch (outline below)

Zama track additions:

- [ ] A working BSC testnet deployment and a live web demo (addresses in the README; merge the `chore/deploy-bnb-pool` rollout so Limit and Scheduled are live, then promote `dev` to `staging` to `main`)
- [ ] Contract and frontend code with project documentation (README, `docs/architecture.md`, `docs/security/2027-01-01-contract-review.md`)
- [ ] A three-minute video
- [ ] An X thread or article

Zama judges score: use case, confidentiality design (what stays encrypted and who can decrypt it), end-to-end functionality, user experience and mainnet readiness. Prize: 10,000 cUSDT across up to five winners. Questions: developer@zama.org.

Before submitting:

- [ ] Open https://tintswap.vercel.app/start in a private window and run the four steps with the test account
- [ ] One real swap, one reveal, one send and one limit order on BSC testnet from the production site
- [ ] README addresses match `packages/contracts/deployments/bscTestnet.json` on `main`
- [ ] Video uploaded (YouTube unlisted or similar) and the link works logged out
- [ ] X post live, link copied into the form

## Project text for the form

**Name:** TintSwap

**One line:** Hidden balances, hidden swaps and hidden orders on BNB Chain, built on Zama's FHEVM.

**Description:** TintSwap is a confidential trading hub on BNB Smart Chain testnet. You claim free hidden test tokens, swap them, send them, place limit orders and scheduled buys, and prove a balance, while amounts stay encrypted onchain. Swaps hide the amount, the direction and whether they filled: both tokens always go in and come back, so a buy, a sell and a refund leave the same public trace (a Hardhat test proves it). Only you can reveal your numbers; you can share them with an accountant for a set time. A test account lets anyone try it without a wallet.

## X post draft

Check before posting: the page lists @BNBCHAIN. Zama's handle is @zama_fhe according to secondary sources; confirm it on Zama's own site before tagging.

> Meet TintSwap: swap, send and set limit orders on BNB Chain with your amounts hidden, even the direction of your trade. Built with @zama_fhe on @BNBCHAIN testnet. No wallet needed to try it: tintswap.vercel.app/start

Length: 216 characters with the link written out, under the 280 limit.

## Video outline (about 2:40)

Record on https://tintswap.vercel.app at desktop width, light mode, with a fresh test account. Keep the cursor slow. Voice over in short sentences.

| Time      | Shot                                                                                             | Say                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| 0:00 0:15 | Home page, scroll the first two sections                                                         | "On a public chain everyone sees your balance and every trade. TintSwap hides the numbers."                |
| 0:15 0:30 | `/start`, press "Try without a wallet", the connected line appears                               | "Judges can try it in a minute. This test account lives only in this browser, with free test BNB."         |
| 0:30 0:50 | `/faucet`, Hidden mode, select USDT and BTC, claim                                               | "Free test tokens arrive already hidden."                                                                  |
| 0:50 1:20 | `/swap`, USDT to BTC, review dialog, switch to "Others see", confirm, result, reveal the balance | "The amount is encrypted in my browser. The pool prices it without reading it. Only I can reveal it."      |
| 1:20 1:40 | `/privacy`, "What others see" next to my view                                                    | "Anyone reading the chain sees my address, the pair and the time. Not the amounts, not the direction."     |
| 1:40 1:55 | `/how-it-works`, open "Check it yourself", the three column trace table                          | "A buy, a sell and a refund leave the same trace. Our test suite proves it, and you can check BscScan."    |
| 1:55 2:10 | `/limit`, set a limit order, show the list with "Hidden direction"                               | "Limit orders and scheduled buys hide the amount, the price and which way they trade."                     |
| 2:10 2:25 | `/sharing`, type an address, press Share, the warning dialog, cancel; then `/proofs` quickly     | "Share with an accountant for a set time, with a clear warning. Or prove a balance with a yes or no link." |
| 2:25 2:40 | README "Who can see what" and "Before mainnet", then the app logo                                | "Every hidden value has an owner-only access list. It is reviewed, tested and honest about its limits."    |

Leave about 20 seconds of slack for the three minute limit. If the swap takes longer on the network, cut the wait in editing rather than speeding up the voice.
