---
date: 2026-12-29
branch: chore/deploy-testnet
base: dev
scenario-impact: none
---

# TintSwap's contracts are live on BSC testnet, with a filled pool and faucet

Every TintSwap contract is deployed on BSC testnet (chain 97). The swap pool holds reserves of all 14 tokens, and the faucet holds 0.1 test BNB for new users' fees. The web app does not use these addresses yet; that comes with live swaps.

## Changes

- `packages/contracts/deployments/bscTestnet.json`:
  - The deployed addresses: the 14 tokens and their confidential versions, the test-token beacon, `TintPrices`, `TintFaucet`, `BnbShield` and `TintSwapPool`.
  - The deployer `0x6dd310c3a935bee0e0666624196026bf8f55aac5` and start block 151198539.
  - Every configured step, and which tokens are seeded.
- `packages/contracts/.openzeppelin/bsc-testnet.json`: OpenZeppelin's record of the deployed implementations. Every future upgrade needs it.
- **The seed mints Zama's test USDC in pieces of at most 1,000,000.** Zama's `USDCMock` reverts `MintAmountExceedsMax` above that, so the first seed run stopped after USDT.
  - The limit is `USDC_MOCK_MAX_MINT` in `config/networks.ts`.
  - The splitting is `scripts/mint-chunks.ts`.
- **The seed is resumable.** It records each finished token under `seeded` in the deployment file and skips it on later runs. USDT, seeded by the first run, was marked by hand after its 10,000,000 was confirmed on chain.
- **Secret scan:** gitleaks' generic rule flagged the beacon's public address, because its field name contains "token". New `.gitleaks.toml` keeps the default rules. It allows only values that are exactly an EVM address, and only in `packages/contracts/deployments/*.json`, for that one rule. A real key in those files is still caught.
- The local `MockOpenMintToken` now enforces the same 1,000,000 limit, with the same error, so local tests match the real token.
- **Deployment cost:** about 0.004 test BNB.
- **Seed:**
  - Reserves: USDT and USDC 10,000,000 each, BTC 200, ETH 5,000, BNB 0.1, gold 3,000, SOL 50,000, XRP 2,000,000, DOGE 10,000,000, silver 200,000, EUR 5,000,000, and TSLA, VOO and QQQ 20,000 each.
  - The faucet's fee drip got 0.1 test BNB.

## Removed

- Nothing.

## Verification

- **New `test/unit/seed.test.ts`.** It failed first, because the helper was missing. It now checks that:
  - the mock refuses a mint above the limit with Zama's error;
  - a 10,000,000 seed splits into 10 accepted mints that add up exactly;
  - remainders and zero amounts are handled.
- All 48 contract tests and `pnpm preflight` pass.
- Read on BSC testnet after deploying:
  - every contract has code and is owned by the deployer;
  - the pool uses `TintPrices` with a 0.3% fee;
  - all 14 confidential tokens wrap the right token and are listed on the pool, each with its price source.
- Read on BSC testnet after seeding: each of our 13 tokens' confidential version holds exactly its seed, and the faucet holds 0.1 test BNB. USDC's confidential version is Zama's shared one, so only its mints and wrap were confirmed.
