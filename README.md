# TintSwap

**Get, shield and swap confidential tokens on BNB Chain.**

Everyone can see that a swap happened. Nobody but you can see how much you traded or what you hold.

TintSwap is a confidential trading hub for BNB Smart Chain testnet, built on the [Zama Protocol](https://docs.zama.org/protocol). It gives users, and every team building on Zama during the BNB Privacy Hackathon, what BSC testnet is missing today:

| Part             | What it does                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| **Faucet**       | Test USDT, BTC, BNB and tokenized stocks, one claim per address per day                         |
| **Shield**       | Turn each token into its confidential version, where balances and amounts are encrypted onchain |
| **Swap**         | Trade between confidential tokens at a listed price, with the amount kept encrypted             |
| **For builders** | Every address and a token list your own project can use                                         |

> This project is not audited, endorsed or operated by Zama. Use at your own risk.
>
> It runs on a test network with test tokens that have no money value.

## Status

The repository foundation is in place. The contracts and the app screens arrive feature by feature; see [`docs/plans/`](docs/plans/) and [`docs/release-notes/`](docs/release-notes/).

## Quick start

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Read next

| Document                                                         | For                                              |
| ---------------------------------------------------------------- | ------------------------------------------------ |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                             | Setup, scripts, branches, commits, pull requests |
| [`docs/engineering-standards.md`](docs/engineering-standards.md) | The coding bar                                   |
| [`docs/architecture.md`](docs/architecture.md)                   | Packages, layers and import rules                |
| [`AGENTS.md`](AGENTS.md)                                         | Rules for AI coding agents                       |
| [`docs/adr/`](docs/adr/)                                         | Architectural decisions                          |
| [`SECURITY.md`](SECURITY.md)                                     | Reporting a vulnerability                        |

## Stack

| Concern         | Choice                                                        |
| --------------- | ------------------------------------------------------------- |
| Framework       | Next.js 16.5, App Router, React 19.3 with the React Compiler  |
| Language        | TypeScript, strict                                            |
| Styling         | Tailwind CSS v4, shadcn/ui                                    |
| Confidentiality | Zama Protocol (FHEVM), ERC-7984 confidential tokens           |
| Network         | BNB Smart Chain testnet (chain id 97)                         |
| Tests           | Vitest, Testing Library; Hardhat with the FHEVM mock          |
| Quality         | ESLint with architecture boundaries, Prettier, knip, gitleaks |
| Git hooks       | Lefthook, commitlint                                          |
| Hosting         | Vercel                                                        |
| Package manager | pnpm                                                          |
