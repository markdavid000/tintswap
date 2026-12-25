# ADR-2026-12-25: Project foundation

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2026-12-25-project-foundation-for-dummies.md](ADR-2026-12-25-project-foundation-for-dummies.md)

## Context

TintSwap is an entry for the Zama track of the BNB Privacy Hackathon (Zama Developer Program Season 6), closing 2027-01-15 23:59 UTC. The track asks for a confidential onchain finance application on BNB Smart Chain testnet, with smart contract and frontend code, a live demo, documentation, a three-minute video and an X post.

BSC testnet has one confidential token today (Zama's cUSDCMock) and no confidential swap. TintSwap fills that gap for users and for other hackathon teams, so it must be live by 2026-12-31, while teams are still building. The repository has to be ready for fast, safe work from the first day.

The owner wants the same structure, gates and workflow as Busted (Season 5) and New Markets: feature-based layers, ADRs, strict gates, protected branches, no comments and no AI attribution. TintSwap is committed as the GitHub account `markdavid000`, the account that submitted Busted, which keeps the project eligible for the returning-builder bonus.

## Options considered

### Starting point

- **Zama's Hardhat or Foundry template on its own.** Fast to start, but none of the gates, layers or docs we rely on.
- **Busted's foundation, adapted.** Every gate and convention already proven over a month of work; only the product-specific parts change.

### Repository shape

- **One pnpm workspace with `apps/web` and `packages/contracts`.** One pull request changes a rule end to end; the app reads ABIs and addresses from the contracts package.
- **Two repositories.** Clean separation, but every rule change spans two pull requests and the ABI can drift from the app.

### When the contracts package arrives

- **Now, empty.** knip and the "packages only when used" rule would fail on a package with no contracts.
- **With the first contract change.** The foundation holds only what it uses; the contracts ADR adds Hardhat, the FHEVM plugin, coverage, Slither and the deploy tasks together.

### Hosting

- **Vercel**, as Busted ended up using: previews per pull request, `staging` and `main` URLs, no Worker-specific build step.
- **Cloudflare Workers via OpenNext**, as New Markets: one more build tool and smoke test to maintain for no gain here.

## Decision

- Adapt Busted's foundation. One pnpm workspace: `apps/web` (`@tintswap/web`) now, `packages/contracts` (`@tintswap/contracts`) with the first contract change. No Turborepo.
- Web: Next.js 16.5 App Router, React 19.3 with the React Compiler, TypeScript strict, Tailwind CSS v4, shadcn/ui when first used, Vitest and Testing Library. Layers and lint boundaries copied from Busted.
- Hosting: Vercel, with `apps/web` as the root directory.
- Branches: feature branch, then `dev` (squash), `staging` and `main` (merge commits), protected by two GitHub rulesets with no bypass, feature branches deleted on merge. The repository is public so free rulesets apply.
- Gates: format, comments, copy, lint, typecheck, tests, knip, production build, smoke test, branch flow and gitleaks, summed up in one `quality` check.
- Local hooks: branch guard, an identity guard that refuses any author email other than `markdavid000`'s GitHub address, Prettier, comment and copy checks, commitlint with a rule rejecting AI attribution.
- No comments anywhere; user-facing text in `copy.ts`, with technical words allowed only in the `developers` and `how-it-works` features.

## Diagram

```
tintswap/
├── apps/web ─────────── reads ABI + addresses ──────────┐
│     Next.js on Vercel                                   │
└── packages/contracts (next) ◄───────────────────────────┘
      Hardhat + FHEVM plugin ── deploy ──► BNB Smart Chain testnet

CI: branch flow │ checks │ tests │ build + smoke │ secrets ──► quality
```

## Consequences

- Work can start on the contracts and screens immediately, with every gate already running.
- The rules that slowed Busted down at times (ADR pairs, preflight) also apply here. With a 2026-12-31 launch, ADRs stay short and are approved quickly.
- The copy check allows token, swap, wallet, network and testnet, because TintSwap's users are crypto-native; it still rejects the machinery underneath.
- Packages added now: Next.js, React, Tailwind, Vitest and Testing Library, ESLint with boundaries, Prettier with the Tailwind plugin, knip, Lefthook, commitlint, TypeScript.

## Verification

- `pnpm preflight` passes: format, comments, copy, lint, typecheck, tests, knip, production build and smoke test.
- The rulesets reject a direct push to `dev`, `staging` and `main`, and the branch flow check rejects a pull request into `main` from anything but `staging`.
