---
date: 2026-12-29
branch: feat/owner-split
base: dev
scenario-impact: none
---

# A separate owner wallet controls TintSwap's contracts

A new command hands every TintSwap contract from the wallet that deployed them to a separate owner wallet. Afterwards, the deploying wallet only pays for things, so it can run the automatic top-ups without being able to change any contract.

## Changes

- `transfer-ownership:bsc-testnet` (`scripts/transfer-ownership.ts`, `scripts/hand-over.ts`):
  - moves the four upgradeable contracts in two steps and the test-token beacon;
  - makes the owner admin of the 12 test tokens, then removes the deployer's admin and mint rights;
  - gives the owner 0.01 test BNB for gas;
  - checks everything on chain and records `owner` in the deployment file.
- New `bscTestnetOwner` network, signing with `BSC_TESTNET_OWNER_MNEMONIC`. `deploy:bsc-testnet` and `seed:bsc-testnet` now run as the owner. `deploymentFile` keeps both networks on the same deployment record.
- `wallet:new` no longer calls every new wallet the deployer, names both keystore entries, and warns never to save over one.
- `CONTRIBUTING.md` describes the two wallets.

## Removed

- Nothing.

## Verification

- New `test/unit/hand-over.test.ts`, written first and failing (module missing). It now proves on a local chain that:
  - the deployer loses every role and cannot mint or upgrade;
  - a second run sends nothing;
  - handing over to the deployer itself is refused.
- All contract tests and `pnpm preflight` pass.
- Run on BSC testnet on 2026-12-29, then read back on chain: the four contracts and the beacon belong to `0x8B42…57f2` with nothing pending; on all 12 test tokens the owner is admin, the deployer holds no role, and the faucet can still mint. The owner kept about 0.0098 of its 0.01 test BNB.
