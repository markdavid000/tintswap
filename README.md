# TintSwap

**Hidden balances, hidden swaps and hidden orders on BNB Chain, built on the Zama Protocol.**

Everyone can see that you used TintSwap. Nobody but you can see how much you hold, how much you traded or which way you traded.

- Live app: [tintswap.vercel.app](https://tintswap.vercel.app) (BNB Smart Chain testnet, chain id 97)
- Try it in 60 seconds: [tintswap.vercel.app/start](https://tintswap.vercel.app/start), no wallet needed
- Built for the Zama track (Confidential Onchain Finance) of the BNB Privacy Hackathon

> TintSwap is not audited, endorsed or operated by Zama. It runs on a test network with test tokens that have no money value.

## What it is

TintSwap is a confidential trading hub. Balances and amounts are encrypted in the browser with Zama's FHEVM and stay encrypted onchain. The contracts price, check and settle swaps on encrypted numbers, and only the account an amount belongs to can turn it back into a number.

## Features

| Feature                       | What you can do                                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faucet                        | Claim 14 test tokens (dollars, crypto, metals, currencies, stocks), visible or already hidden, once a day per token. A one time drip of test BNB covers the first fees.                                          |
| Test account                  | "Try without a wallet" makes a throwaway account that lives only in this browser and gets free test BNB, so judges can try everything without MetaMask.                                                          |
| Shield and unshield           | Turn visible tokens into hidden ERC-7984 tokens and back. BNB shields straight from plain BNB.                                                                                                                   |
| Hidden swaps                  | Swap between hidden tokens at Chainlink prices (signed by the TintSwap server, checked on chain) with a 0.3% fee. Amounts, direction and whether the swap filled are hidden. A refund looks exactly like a fill. |
| Private send                  | Send hidden tokens to any wallet. Only you and the recipient can reveal the amount.                                                                                                                              |
| Limit orders                  | Place an order with a hidden amount, hidden limit price and hidden direction, for 1, 3 or 7 days. A keeper tries open orders; a try looks the same filled or not.                                                |
| Scheduled buys                | Buy on a schedule with a hidden total, hidden amount per buy and hidden direction.                                                                                                                               |
| Balance proofs                | Prove you hold at least an amount of a hidden token and share a link. Anyone with the link sees yes or no, never the balance.                                                                                    |
| Sharing                       | Let an accountant's wallet reveal your hidden values for 1 day, 30 days or 1 year, and remove it any time.                                                                                                       |
| Portfolio                     | Every token you hold, visible and hidden, plus the full wallet history on BNB Chain testnet (not only TintSwap), with a details window per entry.                                                                |
| BNB Chain official token pool | BNB Chain's own testnet tokens (USDT, USDC, BTCB, ETH, DAI, BUSD, XRP) get hidden versions and their own swap pool.                                                                                              |
| Statements                    | Download your activity as a spreadsheet file, built in your browser. Nothing is uploaded.                                                                                                                        |
| What others see               | Your view next to what anyone reading the chain sees, for your own wallet.                                                                                                                                       |
| For builders                  | Every address, the ABIs, a token list and code samples at [/developers](https://tintswap.vercel.app/developers).                                                                                                 |

## Who can see what

"You" is the account that owns the balance, order, plan or proof. "Contract owner" is the admin wallet. "Delegate" is a wallet you shared with on the sharing page. Every hidden value has an access list onchain; the contracts grant access with `FHE.allowThis` and `FHE.allow` after every store, to the owner only. The review in [`docs/security/2027-01-01-contract-review.md`](docs/security/2027-01-01-contract-review.md) checks each contract against these rules.

| Feature        | Public to everyone                                                                                                   | Hidden, and who can reveal it                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hidden balance | That an address holds the token, the visible token's total wrapped supply                                            | The balance: you, the token contract, and a delegate while sharing is active                                                                                                             |
| Shield         | Your address and the amount (it starts as a visible ERC-20 or BNB transfer)                                          | The resulting hidden balance: you                                                                                                                                                        |
| Unshield       | Your address and the amount (it must become a visible number to leave as a normal token)                             | Your remaining hidden balance: you                                                                                                                                                       |
| Swap           | Your address, the pair (in address order), the time, whether a price update was paid for, listed tokens, fee, prices | Amounts in, minimum outs, amounts out: you and the pool. Direction and fill or refund: nobody. Reserves: the pool; the contract owner only after `shareReserve`                          |
| Send           | Sender, recipient, token, time                                                                                       | The amount: you and the recipient                                                                                                                                                        |
| Limit order    | Owner, the two tokens (in address order), expiry, open or closed, each try with its caller and the public price      | Amount, limit price, direction, filled or not, amounts paid and returned: you and the orders contract                                                                                    |
| Scheduled buys | Owner, the two tokens (in address order), interval, end date, next run time, active or not, each run and its caller  | Total budget, amount per buy, budget left, direction, amounts paid and returned: you and the plans contract                                                                              |
| Balance proof  | Holder, token, threshold, request time, and once checked the yes or no answer                                        | The balance itself. The proofs contract computes on it only inside `prove`, with access you grant                                                                                        |
| Sharing        | Nothing from TintSwap's contracts; the delegation is recorded in Zama's access control contract                      | While active, the delegate can reveal everything you can reveal: balances, swap results, orders, scheduled buys. Removing access stops new reveals; it cannot undo what they already saw |
| Faucet, prices | Everything (testnet tools and public prices)                                                                         | Nothing                                                                                                                                                                                  |

Check the swap claim yourself: `packages/contracts/test/unit/pool.test.ts`, "leaves the same public trace for a buy, a sell and a refund", proves that a USDT to BTC swap, a BTC to USDT swap and a refund produce receipts with the same events, topics, token order and transfer count, and gas within 1,000. The numbers are on [/how-it-works](https://tintswap.vercel.app/how-it-works) under "Check it yourself", with steps to compare two swaps on BscScan.

## Architecture

```
 Browser (apps/web, Next.js)                              BNB Smart Chain testnet
┌──────────────────────────────────────┐                ┌──────────────────────────────────────┐
│ feature hooks (wagmi, TanStack Query)│  read / write  │ TintSwapPool   (TintSwap tokens)     │
│                                      ├───────────────►│ TintSwapPool   (BNB Chain tokens)    │
│ Zama SDK, loaded after connect       │                │ TintLimitOrders, TintPlans           │
│   encrypts amounts with a proof      │                │ TintProofs                           │
│   reveals your own values            │                │ ConfidentialToken (ERC-7984) x 21    │
│                                      │     events     │ TintPrices ◄── signed Chainlink      │
│ test account connector (optional)    │◄───────────────┤ TintFaucet, BnbShield                │
└───────────────┬──────────────────────┘                └──────────────────┬───────────────────┘
                │ reveal permit                                             │ FHE operations
                ▼                                                           ▼
        ┌────────────────────┐                                  ┌──────────────────────┐
        │ Zama relayer / KMS │◄─────────────────────────────────┤ Zama coprocessor     │
        └────────────────────┘                                  └──────────────────────┘

 Server routes on Vercel: /api/prices (Chainlink, signed), /api/fee-drip (test BNB), /api/proofs (finishes proofs),
 /api/wallet-history (NodeReal). GitHub Actions: keeper every 30 minutes (runs buys, tries orders), hourly top-up.
```

More in [`docs/architecture.md`](docs/architecture.md).

## Contracts on BSC testnet

From [`packages/contracts/deployments/bscTestnet.json`](packages/contracts/deployments/bscTestnet.json). Every contract we wrote is an upgradeable proxy, so addresses stay fixed.

| Contract                        | Address                                      |
| ------------------------------- | -------------------------------------------- |
| TintSwapPool (TintSwap tokens)  | `0x3bdfC31745F58Be4528F7854279Be1cb0AF54C41` |
| TintPrices                      | `0x0290135d58B702B2125Cc052833d053fd30D6A47` |
| TintFaucet                      | `0xE1006D652eCa5e993b9e71fd804e4aDfa764146A` |
| BnbShield                       | `0xc114164c94A7409d931eb124ecEf7AaBDb3D86ed` |
| TintProofs                      | `0x7C71ce4E762cf2D3D760bBE4995288722f644324` |
| Test token beacon               | `0xBC918DF6c56EafCc400dE797E68C60d6056CCb7b` |
| TintSwapPool (BNB Chain tokens) | `0x474826bE8a2E938d2c3d8F204d351C1c0B0945Ec` |
| TintPlans 2.0.0                 | `0x0FF050c2d9f686C2b88F7ED80F4BcDd841CE100b` |
| TintLimitOrders 2.0.0           | `0xb24369F09d8D41346aF582174b228d45f9Fdc1E6` |

The 1.x contracts `0xE92dD5e491A340bEE071ad2D806756054ca56bC4` (plans) and `0x31BFAE989B4a61BEe15dbF7f7789Ac8dCFf77d19` (limit orders) are paused and retired; the 2.0.0 contracts above hide each order's direction.

The hidden token addresses are in the deployment file and on [/developers](https://tintswap.vercel.app/developers).

## Run it locally

Needs Node 24 and pnpm 11.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

Open http://localhost:3000. The app reads the BSC testnet contracts. Fill `.env.local` with your own free keys: `PRICE_SIGNER_PRIVATE_KEY` (a fresh key from `pnpm --filter @tintswap/contracts wallet:price-signer`, never funded) is needed for swaps, plans and limit orders, display prices need no key; `PYTH_API_KEY` is only used by the price chart; without `RELAYER_MNEMONIC` the test BNB drip and the proof checker are unavailable; without `NODEREAL_API_KEY` the portfolio shows TintSwap's own activity only.

Contracts:

```bash
pnpm --filter @tintswap/contracts test           # Hardhat suite on the FHEVM mock
pnpm --filter @tintswap/contracts coverage:check # after coverage
pnpm --filter @tintswap/contracts deploy:local   # everything on a local node
```

## Tests, CI and security

- `pnpm preflight` runs every gate: format, no comments, plain language copy, compile, lint, typecheck, Vitest and Hardhat tests, knip, production build and a smoke test. CI runs the same, plus:
  - contract coverage (at least 95% lines and 90% branches outside mocks; every contract is above 97% of lines today),
  - Slither 0.11.6, failing on any medium or higher finding,
  - OpenZeppelin upgrade safety on every upgradeable contract,
  - gitleaks.
- Every contract test proves the wrong account cannot read a hidden value.
- Internal security review: [`docs/security/2027-01-01-contract-review.md`](docs/security/2027-01-01-contract-review.md). One critical finding (incomplete price updates) and two medium lock-outs were fixed; oracle latency is accepted for testnet and listed for mainnet.
- Decisions are recorded in [`docs/adr/`](docs/adr/) and every change has a release note in [`docs/release-notes/`](docs/release-notes/).

## Honest limits

- Using TintSwap is public: your address, the time and the pair of every swap, order and plan are visible.
- Shield and unshield amounts are public, because they move visible tokens. Timing between them can link actions.
- Sends show both addresses; only the amount is hidden.
- A swap the reserve cannot cover comes back to you, so repeated swaps can probe whether a reserve holds at least some amount.
- Prices can be up to a minute old; a trader can swap against an old price when the market moves more than the fee.
- One owner wallet can upgrade every contract. New code could use a contract's own access rights, for example to read reserves, order amounts and plan budgets.
- Testnet only, with test tokens. Not audited by an external firm.

## Before mainnet

1. External audit by a firm with FHEVM experience, covering these contracts and OpenZeppelin confidential contracts 0.5.3.
2. Fresh prices in the swap (a few seconds old) or bid and ask pricing per leg, to close oracle latency.
3. Ownership behind a multisig and a timelock for upgrades, price sources and withdrawals, with a separate pause role.
4. Chainlink main-network feeds for every live token, signed by the TintSwap server; test USDT, test USDC and BUSD stay at $1.
5. HCU limits and gas checked on BSC mainnet with the production Zama coprocessor configuration.
6. A public per swap or per block limit so one bad price cannot drain a reserve.
7. No faucet or test tokens: real tokens and their official wrappers.
8. Monitoring of price updates, withdrawals, upgrades, pauses and large reserve changes.

## Stack

| Concern         | Choice                                                        |
| --------------- | ------------------------------------------------------------- |
| Framework       | Next.js 16, App Router, React 19 with the React Compiler      |
| Language        | TypeScript, strict                                            |
| Styling         | Tailwind CSS v4, shadcn/ui                                    |
| Confidentiality | Zama Protocol (FHEVM), ERC-7984 confidential tokens           |
| Prices          | Chainlink data feeds, signed by the TintSwap server           |
| Network         | BNB Smart Chain testnet (chain id 97)                         |
| Tests           | Vitest, Testing Library; Hardhat with the FHEVM mock          |
| Quality         | ESLint with architecture boundaries, Prettier, knip, gitleaks |
| Hosting         | Vercel                                                        |

## Read next

| Document                                                                             | For                                              |
| ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                                                 | Setup, scripts, branches, commits, pull requests |
| [`docs/engineering-standards.md`](docs/engineering-standards.md)                     | The coding bar                                   |
| [`docs/architecture.md`](docs/architecture.md)                                       | Packages, layers and import rules                |
| [`docs/submission/2027-01-14-hackquest.md`](docs/submission/2027-01-14-hackquest.md) | Hackathon submission checklist                   |
| [`AGENTS.md`](AGENTS.md)                                                             | Rules for AI coding agents                       |
| [`SECURITY.md`](SECURITY.md)                                                         | Reporting a vulnerability                        |
