# Top-up plan

## 1. Scope

Part 2 of [ADR-2026-12-29-auto-top-up](../adr/ADR-2026-12-29-auto-top-up.md) (accepted, with the amendment below): an hourly GitHub Actions job that refills the faucet's fee drip and adds a small weekly amount of BNB to the pool, paid by the funding wallet (the old deployer, which owns nothing since the [owner split](2026-12-29-owner-split-plan.md)).

Out of scope: the faucet screen's fallback message (part 3), built with the faucet screen.

## 2. Files

All under `packages/contracts/` unless stated.

| File                           | Change                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `config/top-up.ts`             | `TOP_UP`: faucet floor 0.1 and target 0.25, funding reserve 0.02, weekly pool amount 0.02, window and RPC limits |
| `scripts/top-up-plan.ts`       | `planTopUp` (pure: balances in, amounts out) and `poolWindow` (the weekly window)                                |
| `scripts/top-up-run.ts`        | `runTopUp`: reads balances and chain time, checks the window for an earlier wrap, sends, logs                    |
| `scripts/top-up.ts`            | Entry: `TOP_UP_MNEMONIC` and `BSC_TESTNET_RPC_URL` from the environment; refuses the owner wallet                |
| `package.json`                 | `top-up:bsc-testnet` (`hardhat run --no-compile`)                                                                |
| `.github/workflows/top-up.yml` | Hourly and manual; one run at a time; `contents: read`; only in `markdavid000/tintswap`                          |
| `test/unit/top-up.test.ts`     | New                                                                                                              |
| `CONTRIBUTING.md`              | The command and the two secrets                                                                                  |

## 3. Rules

- **Faucet, every run:** below 0.1 test BNB, send up to 0.25, never leaving the funding wallet under 0.02.
- **Pool, weekly:** during the first six hours of each week (Monday 00:00 to 06:00 UTC), if the funding wallet has not wrapped into the pool since the window opened, deposit 0.02 into WBNB, approve and wrap it to the pool. Only when the funding wallet keeps its 0.02 after whatever the faucet needs.
- **Log:** balances read, what was sent with transaction hashes, or "nothing to send". The key is never printed; GitHub also masks secrets.

## 4. Amendment to the ADR

The ADR tracked the pool top-up as "7 days since the last wrap, read from chain events". The BSC testnet RPCs limit one log search to 10,000 blocks (about 75 minutes at 0.45 s a block), so finding a wrap up to 7 days back would need about 134 searches every hour. The pool top-up instead runs in a fixed weekly window, and the chain is searched only inside that window (at most about 6 searches, only during those six hours) so it never wraps twice. If every run in a window is skipped, that week's 0.02 is skipped too; swaps between other tokens are unaffected.

## 5. Tests

`test/unit/top-up.test.ts`:

- the decision: faucet below and at the floor, the funding reserve, the pool due and not due, the faucet first;
- the window: open at Monday 00:00 UTC, closed six hours later and just before, and open again the next week;
- on a local chain with WBNB and a confidential wrapper: one run refills the faucet to 0.25 and adds 0.02 to the pool's hidden reserve (decrypted to check), a second run that week sends nothing, and the next week wraps again.

## 6. Removed

Nothing.
