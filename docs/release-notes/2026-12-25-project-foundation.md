---
date: 2026-12-25
branch: main
base: main
scenario-impact: none
---

# Project foundation: the TintSwap workspace, tooling and docs

TintSwap now has its repository: the web app, the same structure and gates as Busted, and the documents every contributor reads first. Visitors see a front page that says what TintSwap does.

## Changes

- pnpm workspace with `apps/web` (Next.js on Vercel); `packages/contracts` follows with the first contract change.
- ESLint architecture boundaries and a rule that keeps text out of JSX.
- Checks for zero comments and plain-language user text, run on commit and in CI.
- An identity guard that refuses commits not authored as `markdavid000`.
- CI: branch flow, format, comments, copy, lint, typecheck, knip, tests, production build, smoke test, gitleaks.
- Docs: README, CONTRIBUTING, AGENTS, SECURITY, architecture, engineering standards, ADR templates, plans, release notes.
- Proposed ADR pair: project foundation.

## Removed

- Nothing; this is the first change.

## Verification

- `pnpm preflight` passes, including the production build and the smoke test, which serves `/` with every security header.
