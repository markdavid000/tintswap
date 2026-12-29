# Setting up the TintSwap project, in plain English

- **Status:** Accepted
- **Technical version:** [ADR-2026-12-25-project-foundation.md](ADR-2026-12-25-project-foundation.md)

## What is the problem?

TintSwap has to be live in about a week, because other hackathon teams will only use it if they find it while they are still building. We need a project that is ready for fast work on day one, without cutting corners that cause bugs later.

## What are we doing about it?

We copy the setup we already built and tested for Busted: the same folders, the same automatic checks, and the same rule that every change goes through a review step before it reaches the live site. Only the parts that were about the dice game change.

## What changes for people?

The team can start on the faucet, shielding and swap screens straight away. Every change is checked automatically before it can be merged, and nobody, including the owner, can push straight to the live site. Commits are always credited to the right GitHub account.

## What could go wrong?

The checks add a few minutes to each change, which matters on a one-week deadline. We will keep the decision records short and approve them quickly, rather than skip the checks.
