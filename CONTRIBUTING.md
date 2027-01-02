# Contributing

Thank you for working on TintSwap. This guide covers everything from your first install to a merged pull request.

## Contents

1. [Before you start](#before-you-start)
2. [Prerequisites](#prerequisites)
3. [Getting set up](#getting-set-up)
4. [Project scripts](#project-scripts)
5. [Where code goes](#where-code-goes)
6. [Branches](#branches)
7. [Making a change](#making-a-change)
8. [Commit messages](#commit-messages)
9. [Pull requests](#pull-requests)
10. [Reviewing](#reviewing)
11. [Quality gates](#quality-gates)
12. [Testing](#testing)
13. [UI components](#ui-components)
14. [Writing for users](#writing-for-users)
15. [Dependencies](#dependencies)
16. [Environment and secrets](#environment-and-secrets)
17. [Deployment](#deployment)
18. [Working with AI agents](#working-with-ai-agents)
19. [Reporting bugs and requesting features](#reporting-bugs-and-requesting-features)
20. [Security issues](#security-issues)

## Before you start

Read these once, in full:

- [`docs/engineering-standards.md`](docs/engineering-standards.md): the coding bar. TypeScript, React and hooks, action status, plain language, Solidity and FHE, comments, testing, cleanup.
- [`docs/architecture.md`](docs/architecture.md): the packages, the layers, the import rules, and where each kind of code lives.
- [`AGENTS.md`](AGENTS.md): the governance rules. Written for AI agents, but the lifecycle and review checklist apply to everyone.

Then read the code you are about to change, its callers and its tests. Nobody changes code they have not read.

## Prerequisites

| Tool    | Version                  | Notes                                                                                                                                                     |
| ------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | 24 (see `.nvmrc`)        | pnpm runs every script on Node 24 through `devEngines` in `package.json`, whatever Node your shell has; `pnpm preflight` stops early on any other version |
| pnpm    | pinned in `package.json` | Never use npm or yarn.                                                                                                                                    |
| Git     | 2.40 or newer            | Worktrees are part of the workflow                                                                                                                        |

## Getting set up

TintSwap is committed as the GitHub account `markdavid000`. On the maintainer's machine, Git picks that identity and SSH key from the folder, so clone it under `~/Documents/markdavid000/`:

```bash
cd ~/Documents/markdavid000
git clone git@github.com-markdavid000:markdavid000/tintswap.git
cd tintswap
pnpm install          # installs every package and the Git hooks through Lefthook
pnpm dev              # http://localhost:3000
```

The `identity guard` pre-commit hook refuses a commit whose author email is not `119899637+markdavid000@users.noreply.github.com`, so a commit can never be credited to the wrong account. Other contributors change the expected email in `lefthook.yml` in their own fork, never in a pull request.

To check the production build locally, run `pnpm build` and then `pnpm --filter @tintswap/web start`.

If the hooks are missing, run `pnpm exec lefthook install`.

## Project scripts

Run from the repository root.

| Script                | What it does                                                  |
| --------------------- | ------------------------------------------------------------- |
| `pnpm dev`            | Web app dev server with Turbopack                             |
| `pnpm build`          | Web app production build                                      |
| `pnpm format`         | Format everything with Prettier                               |
| `pnpm format:check`   | Check formatting only                                         |
| `pnpm lint`           | ESLint with the architecture boundaries, zero warnings        |
| `pnpm typecheck`      | Type-check every package                                      |
| `pnpm test`           | Vitest for the web app and Hardhat tests for the contracts    |
| `pnpm knip`           | Unused files, exports and dependencies in every package       |
| `pnpm comments:check` | The no-comments rule                                          |
| `pnpm copy:check`     | The plain-language rule for user-facing text                  |
| `pnpm preflight`      | All of the above plus the production build and the smoke test |

Contract commands run with `pnpm --filter @tintswap/contracts <command>`:

| Command                                   | What it does                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `compile`                                 | Compile the contracts and generate their types                                                               |
| `test` / `coverage` / `coverage:check`    | Hardhat tests on the FHEVM mock, and the 95% line coverage gate                                              |
| `slither`                                 | Slither, failing on medium or higher (needs `pip install slither-analyzer`)                                  |
| `validate-upgrades`                       | OpenZeppelin's storage checks for every upgradeable contract                                                 |
| `wallet:new`                              | Create a deployer wallet and print its address and seed phrase once                                          |
| `wallet:price-signer`                     | Create the price signer key for the web server and print its address once                                    |
| `deploy:local`                            | Deploy everything to an in-memory chain                                                                      |
| `deploy:bsc-testnet` / `seed:bsc-testnet` | Deploy to BSC testnet and fill the swap pools (owner only); `SEED_OFFICIAL=1` seeds the BNB Chain pool       |
| `transfer-ownership:bsc-testnet`          | Hand every contract and test-token admin role from the deployer to the owner wallet (owner only)             |
| `upgrade-faucet:bsc-testnet`              | Upgrade the faucet and set its relayer from `RELAYER_ADDRESS` (owner only)                                   |
| `upgrade-prices:bsc-testnet`              | Upgrade the price contract to signed prices with `PRICE_SIGNER_ADDRESS`; `DRY_RUN=1` plans only (owner only) |
| `use-signed-prices:bsc-testnet`           | Point every live token at its signed Chainlink feed; `DRY_RUN=1` plans only (owner only)                     |
| `upgrade-pool:bsc-testnet`                | Upgrade both swap pools and set the 15 second swap price limit; run after prices (owner only)                |
| `upgrade-plans:bsc-testnet`               | Upgrade scheduled buys so a run refreshes signed prices; run after prices (owner only)                       |
| `upgrade-limit-orders:bsc-testnet`        | Upgrade limit orders so a fill refreshes signed prices; run after prices (owner only)                        |
| `tokenlist`                               | Write `apps/web/public/tokenlist.json` from the deployment                                                   |

CI runs coverage, Slither and the upgrade checks on every pull request.

## Where code goes

Short version. The full rules and the reasons are in [`docs/architecture.md`](docs/architecture.md).

```
apps/web/src/
├── app/                routes, layouts, providers. Thin: composes features.
├── components/
│   ├── layout/         the app shell
│   ├── shared/         reusable composites used by two or more features
│   └── ui/             shadcn primitives
├── features/<name>/    one folder per user area, imported only via index.ts
├── hooks/              hooks shared by two or more features
├── lib/                framework-free code shared by two or more features
└── config/             static configuration

packages/contracts/
├── contracts/          test tokens, confidential wrappers, prices, faucet, shield, the swap pool
├── config/             the token table and BSC testnet addresses
├── scripts/            deploy, seed, token list, upgrade checks, coverage, Slither
├── deployments/        deployed addresses per network
└── test/               unit tests on the FHEVM mock
```

- Code used by one feature lives in that feature. Code two features need moves to `shared`, `hooks` or `lib`.
- Features never import each other. The route composes them.
- Components never call the contract or the Zama SDK. Feature hooks do.
- The contract enforces every rule. The app may check early for instant feedback, but never instead.
- `pnpm lint` fails on any import that breaks these rules.

## Branches

`main` is the repository's default branch, so its README is what visitors see first. Open feature pull requests against `dev` explicitly: `gh pr create --base dev`.

Code flows one way:

```
feature branch ──squash──► dev ──merge──► staging ──merge──► main
                          (develop)      (test)            (production)
```

| Branch    | Purpose                                                   | Accepts pull requests from | Merged by            | Deploys to         |
| --------- | --------------------------------------------------------- | -------------------------- | -------------------- | ------------------ |
| `dev`     | Development. Every feature branch lands here.             | feature branches           | anyone with write    | nothing            |
| `staging` | Testing. Developed features are promoted here and tested. | `dev` only                 | the repository owner | Vercel staging URL |
| `main`    | Production. Tested features are promoted here.            | `staging` only             | the repository owner | Vercel production  |

The rules, enforced by two GitHub rulesets:

- No direct pushes to any of the three, for anyone. Every change arrives by pull request.
- The `quality` check must pass before any merge. A feature branch must also be up to date with `dev`; promotions into `staging` and `main` need not be, because each promotion's merge commit never flows back into `dev`, which only takes squashed pull requests, and `dev` always carries everything `staging` and `main` have.
- The `branch flow` check rejects a pull request into `staging` that is not from `dev`, and one into `main` that is not from `staging`. Urgent fixes take the same path: fix on a branch off `dev`, then promote.
- Feature pull requests into `dev` are squash-merged. Promotions use a merge commit.
- Only the repository owner can merge into `staging` and `main`.
- **"dev: squash-merged features"** covers `dev`, and **"staging and main: promotions by merge commit"** covers `staging` and `main`. Each requires a pull request and the `quality` check, and allows only its merge method; the `dev` ruleset also requires the branch to be up to date. Nobody can bypass them, the owner included, and force pushes and deletion are blocked.
- Feature branches are deleted automatically when their pull request merges. `dev`, `staging` and `main` are never deleted.
- Two local guards catch mistakes before they reach GitHub: the `branch guard` pre-commit hook refuses commits on `dev`, `staging` and `main`, and `.vscode/settings.json` turns on VS Code's branch protection.

Feature branches are named `<type>/<short-description>`, using the same types as commits: `feat/swap-pool`, `fix/faucet-limit`, `chore/upgrade-next`.

## Making a change

1. **Pick or open an issue.** One issue, one branch, one pull request.
2. **Decide.** Non-trivial work (a new feature, dependency, folder convention, build or CI change, a swap, pricing or faucet rule, a contract interface, anything that moves tokens) needs an ADR pair in `docs/adr/`, approved by a maintainer before code is written. See [`docs/adr/README.md`](docs/adr/README.md).
3. **Plan.** For anything larger than a small fix, write `docs/plans/<YYYY-MM-DD>-<topic>-plan.md`.
4. **Branch in a worktree.**
   ```bash
   git fetch origin dev staging main
   git worktree add .worktrees/feat-swap-pool -b feat/swap-pool origin/dev
   cd .worktrees/feat-swap-pool && pnpm install
   ```
5. **Build test-first.** For a bug, write the failing test before the fix.
6. **Remove what you replace.** Old components, styles, contract functions, assets, config and packages go in the same change.
7. **Verify.** Run `pnpm preflight`, then use the change in the browser, in light and dark mode, on a phone-sized viewport, with an own wallet on BSC testnet.
8. **Document.** Add a release note in `docs/release-notes/` from the template, and fix any doc your change made wrong.
9. **Open the pull request** against the branch you cut from.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/). The `commit-msg` hook checks it.

```
<type>(<optional scope>): <summary in the imperative, lower case, no full stop>

<optional body: what changed and why>
```

Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert`, `style`.
Scopes: `web`, `contracts`, `docs`, `ci`, `deps`, `repo`.

```
feat(contracts): pay out swaps at the listed price
fix(web): keep the pending swap visible until it is confirmed
```

Keep commits atomic: one logical change each. AI tools never co-author a commit: no `Co-Authored-By` line for Claude or any other AI, no session trailers, no "Generated with" footers, in commits or PR descriptions. The `commit-msg` hook rejects them.

## Pull requests

- Fill in every section of the template. Unticked boxes need a reason.
- Keep the PR to the scope of its issue. Unrelated fixes get their own PR.
- Include screenshots or a short recording for any UI change, light and dark.
- A contract change lists its new or changed functions, events and errors, and the HCU cost of new encrypted operations.
- The `quality` check must be green. If the base branch moved, update your branch and let CI run again.

## Reviewing

- Open the preview and make a swap. Reading a diff is not reviewing a product.
- These are blocking, not nits: a cross-feature import, a contract call or SDK call in a component, stateful logic inline in a component, an action that skips the shared status model, technical words on screen, any comment, a hidden amount readable by the wrong account, a branch on an encrypted value, a contract function without revert tests, a replaced implementation left behind, a package added before it is used.
- Approve only what you would be happy to maintain.

## Quality gates

Three layers, from fastest to slowest:

| When         | What runs                                                                                                                 | Configured in              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| commit       | Branch guard, identity guard, Prettier on staged files, comment rules, copy rules, commit message lint                    | `lefthook.yml`             |
| push         | `pnpm preflight --fast`: format, comments, copy, lint, typecheck, tests, knip                                             | `lefthook.yml`             |
| pull request | Everything above, the production build, the smoke test, a branch flow check and a secret scan, summed up in one `quality` | `.github/workflows/ci.yml` |

Do not bypass hooks with `--no-verify`. If a hook is wrong, fix the hook in its own PR.

## Testing

- Web: Vitest and Testing Library. Tests sit beside the code they cover: `swap-panel.tsx`, `swap-panel.test.tsx`.
- Query the way a user does: `getByRole`, `getByLabelText`, `getByText`.
- Cover the states that exist: success, empty, loading, error.
- Test custom hooks with `renderHook`.
- Contracts: Hardhat tests against the FHEVM mock, every revert path covered, and a test proving the wrong account cannot read hidden amounts.
- Anything involving token amounts gets exact tests with `bigint` values.
- Never weaken or delete a failing test to get a green run.

## UI components

The design system is shadcn/ui.

```bash
cd apps/web
pnpm dlx shadcn@latest add <component>
```

- Add a component in the PR that first uses it.
- Theme values live in `apps/web/src/app/globals.css`. Change colours there, never in components.
- A component two features need goes to `components/shared/`, not into either feature.
- Merge classes with `cn` from the `cn` package.

## Writing for users

TintSwap is for crypto-native users, including people who have never used a confidential token. Words like token, swap and wallet are fine; the machinery underneath is not. Every word a user reads lives in a feature's `copy.ts`. Read [Plain language](docs/engineering-standards.md#plain-language) before writing any. `pnpm copy:check` rejects technical words.

## Dependencies

- Add a package only in the change that uses it, with the reason in the PR.
- Exact versions only; `pnpm add --save-exact`.
- Dependabot opens update PRs weekly against `dev`. Review the changelog; one upgrade per PR. Zama packages move together and are upgraded by hand.
- When the last user of a package goes, remove the package in the same change. `pnpm knip` fails otherwise.

## Environment and secrets

- Never commit secrets. `.env*` files are ignored; CI scans every PR with gitleaks.
- Local variables go in `.env.local`, copied from the `.env.example` beside it, which lists every setting by name. A change that adds a setting adds its name to that `.env.example` in the same change, and the pull request says so.
- Deployed values are Vercel environment variables, set per environment (Production, Preview).
- Wallet seed phrases (create one with `pnpm --filter @tintswap/contracts wallet:new`) and the RPC address go in Hardhat's keystore, never in a file:
  - `BSC_TESTNET_OWNER_MNEMONIC`: the owner wallet. It owns every contract and runs `deploy:bsc-testnet` and `seed:bsc-testnet`.
  - `BSC_TESTNET_MNEMONIC`: the funding wallet, which deployed the contracts. After the hand-over it owns nothing and only pays for top-ups.
  - `BSC_TESTNET_RPC_URL`: the RPC address.
- The `Keeper` workflow needs the secrets `KEEPER_MNEMONIC` and `BSC_TESTNET_RPC_URL` and the repository variable `TINTSWAP_APP_URL` (the deployed app's address, where it asks `/api/prices` for signed prices).
- The hourly `Top up` workflow needs two repository secrets: `TOP_UP_MNEMONIC` (the funding wallet's seed phrase, never the owner's; the script refuses it) and `BSC_TESTNET_RPC_URL`. Scheduled workflows run only from `main`.
- The web app's server settings (Vercel, and `apps/web/.env.local` for local runs):
  - `PRICE_SIGNER_PRIVATE_KEY`: the price signer key, for signed swap prices (server only, holds no funds).
  - `PYTH_API_KEY`: Pyth, for the price chart history only.
  - `BSC_MAINNET_RPC_URLS` (optional): comma-separated BNB Smart Chain main network RPCs for Chainlink reads.
  - `RELAYER_MNEMONIC`: the relayer wallet behind the gasless fee top-up (`/api/fee-drip`). It holds only its own fee money and can only ask the faucet for a top-up; never the owner's or the funding wallet's phrase.
  - `BSC_TESTNET_RPC_URL`: optional; without it the relayer uses the public BSC testnet RPC.
  - `NODEREAL_API_KEY`: optional; a free NodeReal MegaNode key for the full wallet history on Portfolio Activity (`/api/wallet-history`). Without it the page shows TintSwap's own activity and says the list may be incomplete.
- A secret never gets a `NEXT_PUBLIC_` prefix.

## Deployment

- **Web app:** Vercel deploys from GitHub. A merge to `main` deploys production; `staging` deploys to the staging URL; every pull request gets its own preview link. The Vercel project uses `apps/web` as its root directory.
- **Contracts:** deployed to BSC testnet by the repository owner. Other teams build on our addresses, so every contract we write sits behind an upgradeable proxy (UUPS, or a beacon for the test tokens) whose address never changes. The confidential tokens are OpenZeppelin's audited wrapper, used as published. See the contracts ADR.

## Working with AI agents

AI agents are welcome contributors and follow [`AGENTS.md`](AGENTS.md). As the human driving an agent, you are responsible for its output:

- Approve or reject its ADRs yourself; it may not approve its own.
- Review agent PRs with the same bar as any other.

## Reporting bugs and requesting features

Use the issue templates on GitHub. A good bug report has the steps to reproduce, what you expected, what happened, the browser and device, and the wallet you used.

## Security issues

Do not open a public issue for a vulnerability. Follow [`SECURITY.md`](SECURITY.md).
