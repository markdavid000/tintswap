# Owner split plan

## 1. Scope

Part 1 of [ADR-2026-12-29-auto-top-up](../adr/ADR-2026-12-29-auto-top-up.md) (accepted): move control of every TintSwap contract from the deployer to a separate owner wallet. Then the deployer's seed can go into GitHub for the automatic top-ups without controlling anything.

Out of scope: the top-up script and workflow (part 2) and the faucet fallback screen (part 3), which come next.

## 2. Files

All under `packages/contracts/` unless stated.

| File                            | Change                                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `hardhat.config.ts`             | New `bscTestnetOwner` network: same RPC, accounts from `BSC_TESTNET_OWNER_MNEMONIC`                        |
| `config/networks.ts`            | `deploymentFile(networkName)`: both testnet networks read and write `deployments/bscTestnet.json`          |
| `scripts/hand-over.ts`          | `startHandOver`, `finishHandOver`, `checkHandOver`: the on-chain steps, each skipping what is already done |
| `scripts/transfer-ownership.ts` | Runs both steps with both keystore wallets, gives the owner 0.01 test BNB for gas, checks, records `owner` |
| `scripts/deploy.ts`, `seed.ts`  | Use `deploymentFile`                                                                                       |
| `package.json`                  | `deploy:bsc-testnet` and `seed:bsc-testnet` run as the owner; new `transfer-ownership:bsc-testnet`         |
| `scripts/new-wallet.mjs`        | Generic wording: names both keystore entries and warns never to overwrite one                              |
| `test/unit/hand-over.test.ts`   | New                                                                                                        |
| `CONTRIBUTING.md`               | The two wallets and the new command                                                                        |

## 3. What moves

| Contract                                                | Kind                 | Deployer step              | Owner step                                    |
| ------------------------------------------------------- | -------------------- | -------------------------- | --------------------------------------------- |
| `TintPrices`, `TintFaucet`, `BnbShield`, `TintSwapPool` | UUPS, `Ownable2Step` | `transferOwnership(owner)` | `acceptOwnership()`                           |
| Test-token beacon                                       | `UpgradeableBeacon`  | `transferOwnership(owner)` | none (single step)                            |
| 11 test tokens                                          | `AccessControl`      | grant `DEFAULT_ADMIN_ROLE` | revoke the deployer's `MINTER_ROLE` and admin |

Zama's USDC, its confidential USDC and WBNB are not ours and are untouched. Our confidential tokens have no owner. The faucet keeps its `MINTER_ROLE` on every test token.

## 4. Safety

- `OWNER_ADDRESS` must match the address the owner keystore entry gives, or nothing is sent.
- `BSC_TESTNET_MNEMONIC` must give the recorded deployer.
- Proxies use two steps, so a wrong address can never accept ownership.
- The beacon is moved only after the owner wallet has been read from the keystore, and the run ends with a full check that throws if anything is left.
- Re-running sends nothing for steps already done.

## 5. Tests

`test/unit/hand-over.test.ts`, on a local chain with a faucet, a price source, the beacon and a test token:

- the check reports all six powers the deployer holds before;
- after both steps the check is empty and the deployer holds no role;
- the deployer can no longer mint or upgrade (reverts with the contracts' own errors);
- running again sends nothing;
- handing over to the deployer itself is refused.

## 6. Removed

Nothing.
