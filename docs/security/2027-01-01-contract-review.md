---
date: 2027-01-01
branch: fix/contract-audit
base: dev
scope: packages/contracts
---

# Contract review, 1 January 2027

An internal security review of every contract in `packages/contracts/contracts` and the scripts that deploy, upgrade, seed and run them. It is not an external audit. Mainnet still needs one (see the last section).

## What was checked

Contracts: `TintSwapPool`, `TintPrices`, `TintFaucet`, `BnbShield`, `ConfidentialToken`, `TestToken`, `TintPlans`, `TintLimitOrders`, `TintProofs`, `libraries/PoolJobs`, every interface. Scripts: `deploy*.ts`, `upgrade-*.ts`, `seed*.ts`, `keeper*.ts`, `top-up*.ts`, `hand-over.ts`, `transfer-ownership.ts`, `validate-upgrades.ts`.

Against the "FHE rules" in `docs/engineering-standards.md` and the ADRs in `docs/adr/`, each contract was read for:

- Correctness: accounting, rounding, refunds of BNB change, reentrancy, access control, pause paths, initializer protection, unchecked return values, upgrade storage safety (ERC-7201 namespaces, no new storage in this change).
- Confidentiality: `FHE.allowThis` and `FHE.allow` after every stored handle, access given to the right account only, no branching or reverting on hidden values, events that carry only handles, fill and no fill (or swap direction) looking the same in logs, gas and transfers, public reveals verified with `FHE.checkSignatures` and replay protection, and hidden inputs bound to the right account (`FHE.fromExternal`, `PoolJobs.inputFrom`, `FHE.isSenderAllowed`).
- Prices: staleness, confidence, the Pyth Pro payload parser, fee handling.
- MEV and front running, griefing and denial of service (loops, caps), keeper abuse.
- Mainnet readiness: owner powers, pausing, emergency exits, timelocks, events for every state change.

Tools: the Hardhat suite (now 126 tests), `validate-upgrades`, `coverage:check` (every contract at least 99% of lines), Slither 0.11.6 (no medium or higher finding), solhint, eslint and tsc.

## Findings

| ID  | Severity | Contract                   | Title                                                                  | Status                   |
| --- | -------- | -------------------------- | ---------------------------------------------------------------------- | ------------------------ |
| C-1 | Critical | TintPrices                 | A signed price update without its exponent or confidence was accepted  | Fixed                    |
| M-1 | Medium   | TintPlans                  | Plans with no end date limit could lock everyone out of new plans      | Fixed                    |
| M-2 | Medium   | TintLimitOrders            | Throwaway orders could fill the 30 order limit with nobody to clear it | Fixed                    |
| M-3 | Medium   | TintSwapPool, TintPrices   | Prices up to a minute old can be traded against (oracle latency)       | Fixed                    |
| L-1 | Low      | TintSwapPool               | Hidden price math could overflow for a price above about $18.4M        | Fixed                    |
| L-2 | Low      | TintSwapPool               | Anyone can learn whether a reserve covers an amount by trying a swap   | Accepted                 |
| L-3 | Low      | TintProofs                 | Fifty waiting proofs block new ones until someone finishes them        | Accepted                 |
| I-1 | Info     | TintLimitOrders            | Price ratio has 8 decimals, so very lopsided pairs cannot be expressed | Accepted                 |
| I-2 | Info     | TintPlans, TintLimitOrders | Tokens sent with a plain transfer (not transfer and call) are stuck    | Accepted                 |
| I-3 | Info     | TintProofs                 | A proof is a snapshot; the balance can change afterwards               | Accepted                 |
| I-4 | Info     | All upgradeable contracts  | One owner wallet holds every power, with no timelock                   | Mainnet item             |
| I-5 | Info     | TintPrices                 | Stablecoins use fixed prices on testnet                                | Mainnet item             |
| I-6 | Info     | TintFaucet, TestToken      | Testnet only                                                           | Do not deploy on mainnet |

### C-1 (Critical, fixed): incomplete Pyth Pro updates

Pyth Pro lets any API client choose which properties a signed update carries. `TintPrices._readFeed` stored whatever properties were present, so:

- An update with `price` but no `exponent` stored exponent 0. A $1 stablecoin with mantissa `100000000` (exponent -8) then read as $100,000,000 per token. The update has a newer publish time, so it replaced the good price, and the attacker could swap in the same transaction and empty every other reserve.
- An update without `confidence` stored 0 and skipped the 1% confidence check.
- An update with only `exponent` stored price 0 and blocked every swap of that token until the next full update.

Fix: every feed must carry `price`, `exponent` and `confidence` exactly once, otherwise the update reverts with `IncompleteFeed(feedId)`. The web app and keeper already ask for exactly these three, so honest clients are unaffected. Test: `prices.test.ts`, "refuses a feed that leaves out its price, exponent or confidence" (red before the fix: the price-only update was stored).

### M-1 (Medium, fixed): plan lock-out

`TintPlans` allowed 3 active plans per account and 50 in total, and only the plan owner could cancel before `endsAt`, which had no upper limit. 17 throwaway accounts with empty budgets could hold all 50 slots forever. An interval near `2^64` also made `run` overflow for good.

Fix: `endsAt` must be within `MAX_DURATION` (366 days; the longest schedule the app offers is 52 weekly buys, about 360 days) and `interval` at most `MAX_DURATION` (`EndTooFar`, `IntervalTooLong`). The contract owner may now cancel any plan. The rest of the budget always goes back to the plan owner, never to the caller, so this is a clean-up power, not a custody power. Tests in `plans.test.ts`, "TintPlans length and clean-up".

### M-2 (Medium, fixed): order lock-out

`TintLimitOrders` has the same 30 order limit. Orders last at most 7 days, but the spam can be renewed every week. Fix: the contract owner may cancel any order; the rest always returns to the order owner. Test in `limit-orders.test.ts`, "TintLimitOrders clean-up".

### M-3 (Medium, fixed): oracle latency

Fixed in `TintSwapPool` 1.3.0, `TintPrices` 1.3.0 and `TintLimitOrders` 2.1.0 ([ADR-2027-01-01-fresh-swap-prices](../adr/ADR-2027-01-01-fresh-swap-prices.md)): swaps refuse a stored price older than `swapMaxAge` (15 seconds), and each leg is priced at the cautious side of the confidence band. The original finding follows.

The pool prices every swap at the stored Pyth price, which may be up to `maxAge` old (60 seconds today, 120 at most). The swapper decides whether to push a fresh update and which fresh signed update to push. When the market moves more than the fee (at most 1%) inside that window, a trader can swap against the old price at the reserve's expense. Hidden amounts and hidden direction stop sandwich attacks, but not this.

Before mainnet, do at least one of:

- Require a price update in the same swap that is at most a few seconds old (a `maxAge` of 5 to 10 seconds).
- Price each leg with Pyth Pro's best bid and best ask. Each leg in `_fill` already has a known direction (A to B and B to A are computed separately), so this keeps the direction hidden.
- Widen the quote by the published confidence.

### L-1 (Low, fixed): overflow headroom

`_fill` multiplies the amount (below `2^64`) by `price * (10000 - fee)` in `euint128`. A price above `2^64 / 10000` (about $18.4M per whole token at 8 decimals) could wrap the product and pay a wrong amount. Fix: the pool reverts with `PriceOutOfRange(token, price)` above `MAX_PRICE`. It checks a public price only, so it reveals nothing. Test in `pool.test.ts`, "TintSwapPool price bounds".

### L-2 (Low, accepted): reserve probing

A swap that the reserve cannot cover returns the input. Anyone can decrypt their own result, so repeated swaps can tell whether a reserve is at least some amount. This costs only network fees and is inherent to hidden reserves with all-or-nothing fills. Amounts of other users stay hidden.

### L-3 (Low, accepted): waiting proofs

`TintProofs` keeps at most 50 unfinished proofs. Anyone can finish a proof with the public reveal, and the keeper asks the proofs route to finish them on every run, so the limit clears itself.

### Informational

- I-1: `TintLimitOrders.PRICE_UNIT` is `1e8`. A pair where one token is worth less than `1e-8` of the other rounds to 0. Fine for the listed pairs.
- I-2: tokens sent to `TintPlans` or `TintLimitOrders` with a plain confidential transfer are not tied to any plan or order, and there is no rescue function, on purpose. A rescue would need the owner to take custody.
- I-3: a finished proof says the balance was at least the threshold at `provenAt`. It does not follow the balance afterwards.
- I-4: see "Owner powers".
- I-5: fixed prices cannot follow a depeg. Use Pyth feeds for every token on mainnet.
- I-6: the faucet, its fee drip and `TestToken` minting exist only for testnet.

### Checked and found sound

- Every stored handle gets `FHE.allowThis` and `FHE.allow` for the owner only (`_keep` and `_keepFlag` in the job contracts, OpenZeppelin `ERC7984._update` in the tokens).
- No contract branches or reverts on a hidden value. Fills and refunds use `FHE.select`.
- Swap direction is hidden: both legs are always pulled and always paid, the same FHE operations run either way, and `Swapped` carries only the pair. The existing test "looks the same on chain whichever way the swap goes" covers the transfers.
- A limit order attempt always runs the same pool swap and the same payout, filled or not, so fill and no fill look the same in logs, transfers and gas. A filled order stays `open` on purpose; closing it would reveal the fill.
- Inputs are bound to the right account: `swap` uses `FHE.fromExternal` (the caller), the job contracts use `PoolJobs.inputFrom` with the token owner `from`, and `swapEncrypted` requires `FHE.isSenderAllowed` on every handle. Tests prove another account's input is refused.
- Every calculation uses the amount that actually arrived (the handle the token returns).
- `TintProofs.finalize` verifies the reveal with `FHE.checkSignatures` on one handle in a fixed order and cannot be finished twice.
- All proxies disable initializers in the constructor, are deployed with their initializer in the same transaction, use ERC-7201 storage, and `_authorizeUpgrade` is owner-only. This change adds constants and code only, no storage, and `validate-upgrades` passes.
- Cancel is never paused, so users can always take their funds out of plans and orders. Pool `withdraw` is not paused, so the owner can always move reserves.
- BNB change is refunded at the end of each call behind a reentrancy guard; a caller that refuses change reverts the whole call.
- The keeper refuses to run with the owner wallet and cannot take funds; it can only choose the moment within a plan's window and whether to push a fresh price.

## Who can see what

"Owner" below means the account that placed the order, created the plan or requested the proof. "Contract owner" is the admin wallet.

| Contract              | Public to everyone                                                                                                                                  | Hidden, and who can read it                                                                                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ConfidentialToken     | Holder addresses, sender and receiver of each transfer, wrap and unwrap amounts (the visible token side), total wrapped supply of the visible token | Each balance and transfer amount: the holder (and the other party for a transfer) and the token contract. Anyone the holder allows, or delegates to on the sharing page, until the delegation ends |
| TintSwapPool          | Swapper, pair, time, whether a price update was paid for, listed tokens, fee, prices                                                                | Amounts in, minimum outs, amounts out: the swapper and the pool. Direction: nobody. Reserves: the pool and its token; the contract owner only after calling `shareReserve`                         |
| TintLimitOrders       | Owner, the two tokens, side (buy or sell), expiry, open or closed, each attempt with its caller and the public price at that moment, who cancelled  | Amount, limit price, filled or not, amount bought, amount returned: the owner and the contract                                                                                                     |
| TintPlans             | Owner, the two tokens, interval, end date, next run time, active or not, each run and its caller, who cancelled                                     | Total budget, amount per run, budget left, amount bought each run, amount returned: the owner and the contract                                                                                     |
| TintProofs            | Holder, token, threshold, request time, and once finished the yes or no answer and when it was checked                                              | The balance itself. The contract can compute on the balance handle the holder shared with it, and only inside `prove` for the holder's own balance                                                 |
| BnbShield             | Who shielded and how much BNB (the BNB sent is public)                                                                                              | The resulting hidden balance: the holder and the token                                                                                                                                             |
| TintFaucet, TestToken | Everything (testnet tools)                                                                                                                          | Nothing                                                                                                                                                                                            |
| TintPrices            | Everything (prices are public by design)                                                                                                            | Nothing                                                                                                                                                                                            |

Sharing: the sharing page uses Zama's `delegateForUserDecryption` with the wildcard contract. While it is active, the delegate can reveal everything the sharer can reveal (balances, swap results, orders, plans), not only balances. Revoking stops new reveals; it cannot take back what was already read.

## Owner powers today

One wallet owns every proxy. It can:

- Upgrade any contract. New code could use the contract's own access rights, for example to read pool reserves, order amounts and plan budgets, or to move funds the contract holds. This is the main trust assumption.
- Withdraw any pool reserve, change the fee (at most 1%), list and delist tokens, change or remove price sources, pause swaps, new orders, new plans and new proofs.
- Cancel any plan or order (new in this change). The funds always go back to their owner.

## Before mainnet

1. External audit by a firm with FHEVM experience, covering these contracts and OpenZeppelin confidential contracts 0.5.3.
2. Fix M-3 (fresh price in the swap, or bid and ask pricing).
3. Move ownership to a multisig behind a timelock (for example a 48 hour `TimelockController`) for upgrades, price sources and withdrawals, with a separate pause role that can act at once.
4. Pyth feeds for every token, including stablecoins; review `maxAge` and the 1% confidence limit per feed.
5. Check HCU limits and gas on BSC mainnet with the production Zama coprocessor configuration, and check `ZamaConfig` has BSC mainnet addresses.
6. A per-transaction or per-block swap limit (public, on the pool) so one bad price cannot drain a whole reserve.
7. Do not deploy `TintFaucet` or `TestToken`; use the real tokens and their official wrappers.
8. Monitoring of `PriceStored`, `Withdrawn`, `Upgraded`, `Paused` and unusually large reserve changes (through `shareReserve`).

## Testnet upgrade

The fixes change `TintPrices` (1.2.0), `TintSwapPool` (1.2.0), `TintPlans` (1.1.0) and `TintLimitOrders` (1.1.0). The owner runs:

```sh
pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet
pnpm --filter @tintswap/contracts upgrade-pool:bsc-testnet
pnpm --filter @tintswap/contracts upgrade-privacy:bsc-testnet
```

`TintPrices` should go first, since C-1 is the one that matters.
