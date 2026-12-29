# ADR-2026-12-29: Automatic top-ups and a separate owner wallet

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-29
- **Companion:** [ADR-2026-12-29-auto-top-up-for-dummies.md](ADR-2026-12-29-auto-top-up-for-dummies.md)

## Context

TintSwap is deployed on BSC testnet (`packages/contracts/deployments/bscTestnet.json`, deployer `0x6dd310c3a935bee0e0666624196026bf8f55aac5`, start block 151198539). Two balances run down with use and need refilling:

- **The faucet's fee drip.**
  - `TintFaucet.claimFeeDrip` sends a new user 0.005 test BNB, once per address, to recipients holding at most 0.002.
  - It is capped at 0.25 a day (`FAUCET.feeDrip` in `config/tokens.ts`).
  - With too little BNB in the faucet it reverts `FeeDripEmpty`; over the cap it reverts `FeeDripDailyCapReached`.
  - The faucet's native balance is public, and `receive()` accepts plain transfers.
- **The pool's BNB reserve.**
  - This is the pool's cWBNB balance, an encrypted `euint64` (`TintSwapPool.reserveOf`). Nobody can read it, the owner included, by design.
  - It only falls when more value is swapped into BNB than out of it.
  - It can be refilled by wrapping test BNB into WBNB and calling the cWBNB wrapper's `wrap(pool, amount)`, as `scripts/seed.ts` does.

The owner does not want to watch these balances. They will keep claiming test BNB from the official BNB Chain faucet into one wallet, the deployer: the official faucet requires the recipient to hold a small mainnet balance, and the deployer meets it. Refills should come from that wallet automatically.

**Constraints:**

- **A contract cannot pull native BNB from a wallet.** Only a key holder can send it. Automation therefore means a scheduled process that holds a wallet key.
- **The deployer currently has total control:**
  - it owns all four UUPS proxies (`TintPrices`, `TintFaucet`, `BnbShield`, `TintSwapPool`), which use `Ownable2StepUpgradeable` and authorise upgrades through `onlyOwner`;
  - it owns the test-token `UpgradeableBeacon`, which uses `Ownable`, a single-step transfer;
  - it holds `DEFAULT_ADMIN_ROLE` on the 12 `TestToken` proxies, and after seeding also `MINTER_ROLE`.

  A key stored for automation must not have these powers. A leak would let someone upgrade or pause TintSwap during judging.

- **The repository is public,** so GitHub Actions minutes are free. Scheduled workflows run only on the default branch (`main`), may start late under load, and are disabled after 60 days without repository activity.
- **The faucet screen is not built yet** (web app slice 2). Any change to it lands when that screen is built.

## Options considered

### Option A: GitHub Actions job with a funding-only wallet, and a separate owner wallet

Ownership moves to a new owner wallet whose seed phrase lives only in the owner's local Hardhat keystore. The deployer keeps no roles and becomes a funding-only wallet. Its seed phrase goes into a GitHub Actions secret used by an hourly scheduled job, which tops up the faucet and adds a small weekly amount to the pool's BNB.

A leaked funding key loses at most the test BNB in that wallet. It costs nothing to run, and the owner keeps claiming to the same address as today.

### Option B: The same job using the deployer key, with no ownership change

Less work, but the key in GitHub can upgrade, pause and mint everywhere. Rejected for that reason.

### Option C: Vercel Cron

Vercel Cron could run the same job. Vercel's Hobby plan runs cron jobs at most once a day, though. It would also put the funding key in the same environment as the public web app. Option A keeps it apart.

### Option D: On-chain automation services (Chainlink Automation, Gelato)

These hold their own balance in another token or in credits, which then needs topping up in turn. That recreates the problem, and adds an outside dependency.

### Option E: Manual refills

This is what the owner asked to avoid.

## Decision

Option A, in three parts.

### 1. Owner wallet split

- **Create the owner wallet.** The owner creates it with `pnpm --filter @tintswap/contracts wallet:new` and stores the seed phrase as `BSC_TESTNET_OWNER_MNEMONIC` in the Hardhat keystore.
- **New network entry.** `hardhat.config.ts` gains `bscTestnetOwner`, using that variable and the same RPC address. `deploy.ts` and `seed.ts` keep working unchanged against `bscTestnet` until ownership has moved, and run against `bscTestnetOwner` afterwards.
- **New script, `scripts/transfer-ownership.ts`.** Run in two steps:
  - **Deployer steps (`--network bscTestnet`):**
    - `transferOwnership(owner)` on the four proxies; these are two-step.
    - `transferOwnership(owner)` on the beacon.
    - Grant `DEFAULT_ADMIN_ROLE` on the 12 test tokens.
    - Send 0.01 test BNB to the owner wallet for its gas.
  - **Owner steps (`--network bscTestnetOwner`):**
    - `acceptOwnership()` on the four proxies.
    - Revoke the deployer's `DEFAULT_ADMIN_ROLE` and `MINTER_ROLE` on the test tokens.
  - **Safety:**
    - The owner address is read from the owner keystore account, never typed in, because the beacon's single-step transfer cannot be undone.
    - The script verifies every owner and role on the chain before it finishes.
    - Each step records progress in the deployment file, so it can be re-run safely.
- **Deployment record.** `deployments/bscTestnet.json` gains an `owner` field.

### 2. Scheduled top-ups

- **New script, `scripts/top-up.ts`.** It uses viem directly, with no Hardhat keystore. It reads the funding seed phrase from the `TOP_UP_MNEMONIC` environment variable and the RPC address from `BSC_TESTNET_RPC_URL`.
- **Faucet top-up, every run:**
  - If the faucet holds less than 0.1 test BNB, send enough to bring it to 0.25, one day's cap.
  - Only send what leaves the funding wallet at least 0.02 for its own gas.
- **Pool BNB top-up, weekly:**
  - Once every 7 days, tracked by the time of the funding wallet's last `wrap` to the pool, which is read from chain events.
  - Wrap 0.02 test BNB into the pool's cWBNB reserve: `WBNB.deposit`, then `approve`, then `wrap(pool, amount)`.
  - Only when the funding wallet would still keep 0.02 plus whatever the faucet needs, so the faucet comes first.
- **Logging:** every run prints what it read and sent, or why it sent nothing, to the job log. It never prints the key.
- **New workflow, `.github/workflows/top-up.yml`:**
  - Runs on `schedule: cron "0 * * * *"` (hourly), plus `workflow_dispatch` for manual runs.
  - `concurrency: top-up`, so two runs never send twice.
  - Permissions: `contents: read`, nothing else.
  - Secrets: `TOP_UP_MNEMONIC` (the deployer's seed phrase, which is then funding-only) and `BSC_TESTNET_RPC_URL`.
  - It starts running once this reaches `main`.
- **Settings:** the threshold, target, reserve and weekly amount are constants in `config/top-up.ts`, next to `FAUCET`.

### 3. Fallback in the app

When the faucet screen is built, it reads the faucet's balance and `feeDrip()`. If the balance is below the drip amount, or today's drips plus one would pass the cap, the fee top-up is replaced by this message:

> We can't send test BNB right now. Get some from the official BNB Chain faucet.

The message has a button that opens https://www.bnbchain.org/en/testnet-faucet in a new tab. The wording goes in the faucet feature's `copy.ts`.

### Amendment, 2026-12-29: weekly window for the pool top-up

The BSC testnet RPCs limit one log search to 10,000 blocks, about 75 minutes. Finding the last wrap up to 7 days back would need about 134 searches every hour. The pool top-up therefore runs in a fixed weekly window instead, the first six hours of each week (Monday 00:00 to 06:00 UTC). The chain is searched only inside that window, so the pool is never wrapped twice in one week. If every run in a window is skipped, that week's 0.02 is skipped. The amount, the reserve and the faucet's priority are unchanged.

## Diagram

```
Owner (you)                    GitHub Actions (hourly)                  BSC testnet
───────────                    ──────────────────────                   ───────────
claims test BNB ─────────────► funding wallet (old deployer) ◄─ key in secret TOP_UP_MNEMONIC
                                    │
                                    ├─ faucet < 0.1 ? send up to 0.25 ───► TintFaucet (balance public)
                                    └─ 7 days since last ? 0.02 ─► WBNB ─► cWBNB.wrap(pool) ─► TintSwapPool reserve (encrypted)

owner wallet (keystore on your Mac only)
  └─ owns TintPrices, TintFaucet, BnbShield, TintSwapPool, the beacon, test-token admin roles

App (faucet screen): faucet balance or daily cap too low ─► "Get some from the official BNB Chain faucet" ─► bnbchain.org
```

## Consequences

- **Gains:**
  - The owner funds one wallet and never checks balances.
  - The faucet refills within about an hour of running low.
  - Users who still find it empty get a clear way to get test BNB.
- **Security improves:** the key stored online can only spend test BNB. Upgrades, pausing and minting need the owner's local keystore.
- **Costs:**
  - A few one-off transactions for the split, about 0.01 test BNB plus gas.
  - Two new keystore and secret entries to manage.
  - Scheduled runs can be delayed, and stop after 60 days without repository activity.
  - The job only runs from `main`, so it starts after promotion.
- **The pool's BNB is refilled blind:** a fixed 0.02 a week, because its reserve cannot be read. If the funding wallet runs dry, the pool's BNB stops growing, but swaps between other tokens keep working.
- **Mint rights:** after the split, the deployer can no longer mint test tokens or upgrade anything. The faucet keeps its `MINTER_ROLE`.
- **Packages:** none added. `viem` is already a dependency of `packages/contracts`.
- **New configuration:**
  - the keystore variable `BSC_TESTNET_OWNER_MNEMONIC`;
  - the GitHub secrets `TOP_UP_MNEMONIC` and `BSC_TESTNET_RPC_URL`;
  - the `bscTestnetOwner` network;
  - `config/top-up.ts`.
- **Nothing is removed.**

## Verification

- **Hardhat tests on the local chain for `top-up.ts` logic.** Its decision function is pure, taking balances and the time since the last pool top-up and returning the transfers. The tests cover:
  - a faucet below and above the threshold;
  - a funding wallet too low to keep its reserve;
  - the weekly pool top-up due and not due;
  - the faucet taking priority over the pool.
- **Hardhat test for `transfer-ownership.ts`** on the local chain. It ends with every proxy, the beacon and every test-token admin role held by the owner, and none by the deployer. It also shows that the deployer can no longer upgrade or mint, and that re-running changes nothing.
- **On BSC testnet after the split:** read every owner and role on chain, and run the workflow once by hand (`workflow_dispatch`). Check that the faucet balance rises to 0.25 and the log shows no key.
- **Web, when the faucet screen is built:** tests for the fallback when the faucet is empty and when the daily cap is reached.
- **Preflight:** `pnpm preflight` clean.
