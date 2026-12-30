# ADR-2026-12-29: Gasless fee drip through a relayer

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-29
- **Companion:** [ADR-2026-12-29-gasless-fee-drip-for-dummies.md](ADR-2026-12-29-gasless-fee-drip-for-dummies.md)

## Context

- `TintFaucet.claimFeeDrip()` sends 0.005 test BNB once per address. The user must send that call themselves, so a wallet with exactly 0 test BNB can't use it. Brand-new testers, the people who most need it, arrive with 0.
- The official BNB Chain faucet needs no signature: its server sends the BNB and pays the fee.
- Measured on BSC testnet on 2026-12-29:
  - gas price 0.1 gwei;
  - `claimMany` for all 13 tokens costs 5,512,424 gas hidden (0.00055 BNB) and 908,092 gas visible (0.00009 BNB);
  - so 0.005 BNB covers about 9 hidden claim-all runs, or a few dozen swaps, shields and sends.
- Live drip settings: amount 0.005, daily cap 0.25 (50 new users a day), max recipient balance 0.002.
- `ADR-2026-12-29-auto-top-up` kept every key off Vercel. This record revisits that for one narrow key.

## Options considered

### Option A: keep it as built

Zero-balance wallets go to the official faucet first. One extra site for the first visit only. No new risk.

### Option B: server sends BNB straight from a wallet

An API route holds a funded wallet's key and sends 0.005 to anyone who asks. The once-per-address and daily-cap rules would have to live on the server, which needs storage (Vercel KV, a new dependency). A leaked key loses the whole wallet's balance.

### Option C: relayer calls the faucet on the user's behalf

- **Contract:** upgrade `TintFaucet` (UUPS) with:
  - a `relayer` address, appended to the end of the ERC-7201 storage struct, which is upgrade-safe;
  - `setRelayer(address)`, owner only, emitting `RelayerChanged`;
  - `claimFeeDripFor(address user)`, relayer only, failing with `NotRelayer` otherwise.
- **Same rules for both paths:** `claimFeeDrip()` and `claimFeeDripFor` share one internal `_drip(user)`. Every rule stays on chain and applies to `user`: once per address, max balance, daily cap, paused.
- **Relayer wallet:** a new wallet that holds only enough test BNB for its own fees, about 0.01. One relay call costs about 60,000 gas (0.000006 BNB), so 0.01 lasts roughly 1,600 drips. It holds no role on any other contract, and the BNB it hands out comes from the faucet contract, not from it.
- **Web:** `POST /api/fee-drip` takes `{ address }`. It simulates `claimFeeDripFor` first, so refusals come back with their plain-language reason, then sends and returns the transaction id. The key is `RELAYER_PRIVATE_KEY`, server-only in Vercel and in git-ignored `.env.local`, never `NEXT_PUBLIC_`.

## Decision

Option C.

- **UI:**
  - A wallet with too little test BNB to pay fees sees "Get free test BNB" with no wallet confirmation, then a toast when it lands.
  - The existing self-claim stays for wallets that can pay.
  - When the drip is empty or at today's cap, the official-faucet link shows as now.
- **Top-ups:** the hourly job also refills the relayer from the funding wallet, with floor 0.005 and target 0.01. The amounts go in `config/top-up.ts`.
- **Owner steps:** you run the upgrade and `setRelayer` from the owner wallet with the existing hand-over style scripts, and create the relayer wallet with `pnpm wallet:new`. You add its key to Vercel yourself.

## Diagram

```
Browser ──POST {address}──► /api/fee-drip (Vercel, RELAYER_PRIVATE_KEY)
                                │ simulate, then send claimFeeDripFor(address)
                                ▼
                         TintFaucet (proxy) ── rules: once, max balance, daily cap, paused
                                │ 0.005 test BNB from the faucet's own balance
                                ▼
                          user's wallet
Hourly top-up job ──► refills faucet drip and the relayer's fee money
Owner wallet ──► setRelayer(new | 0) to rotate or switch off
```

## Consequences

- **Better:**
  - A tester with an empty wallet goes from nothing to claiming in one click, without leaving TintSwap.
  - It closes the last gap in the zero-to-swap path, which is worth showing in the video.
- **Worse:**
  - A key now lives on Vercel. If it leaked, the attacker could only spend the relayer's own fee money (about 0.01) and send drips to addresses within the on-chain rules. The daily cap bounds that at 0.25 test BNB a day.
  - Someone could use fresh addresses to use up the day's cap. Honest users would then get the official-faucet link until the next UTC day. Bot protection can be added later if that happens.
- **Recovery:** the owner rotates or disables the relayer with `setRelayer`.
- **Contract change:** a storage append and two new functions on `TintFaucet`. `pnpm validate-upgrades` must pass.
- **Packages:** none added. The route uses viem, which we already have.

## Verification

- **Hardhat:**
  - `claimFeeDripFor` by the relayer pays the user;
  - a non-relayer is refused with `NotRelayer`;
  - every existing drip rule applies to `user`, not the relayer: used, balance too high, empty, cap, paused;
  - `setRelayer` is owner only and emits its event;
  - the upgrade keeps existing storage (`validate-upgrades`).
- **Vitest:**
  - the route rejects a bad address;
  - it maps each refusal to its copy;
  - it never echoes the key;
  - the fee panel shows "Get free test BNB" for a low-balance wallet and the official link when the drip is unavailable.
- **BSC testnet:** after the upgrade, a fresh wallet with 0 test BNB gets 0.005 from the button, then claims all 13 hidden tokens.
