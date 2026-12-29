# ADR-2026-12-26: Contracts: test tokens, faucet, confidential tokens, prices, swap and send

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-26
- **Companion:** [ADR-2026-12-26-contracts-for-dummies.md](ADR-2026-12-26-contracts-for-dummies.md)

## Context

TintSwap must be live on BNB Smart Chain testnet by 2026-12-31 so other hackathon teams can build on it. On 2026-12-26, Zama's official token list for BSC testnet holds one confidential token, `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`), wrapping `USDCMock` (`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`), whose `mint(address,uint256)` is open to anyone. There is no confidential USDT, BTC, ETH, BNB or stock token, and no confidential swap.

Facts checked on 2026-12-26 that shape this decision:

| Fact                                                                                                                                                                                                                                                                | Consequence                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `@fhevm/solidity` `latest` (0.13.4) has no BSC config; `0.14.9` (tag `next`, 2026-12-09) adds `ZamaBscConfig` and chain 97                                                                                                                                          | We use `0.14.9`, pinned                                                                     |
| `@openzeppelin/confidential-contracts` 0.5.3 is the current release and depends on `@fhevm/solidity` 0.11.1                                                                                                                                                         | A compile spike must prove its contracts build against 0.14.9 before anything else          |
| `@zama-fhe/sdk` 3.10.0 exports `bscTestnet`                                                                                                                                                                                                                         | The app can encrypt and reveal on BSC testnet                                               |
| OpenZeppelin's `ERC7984ERC20Wrapper` caps confidential decimals at 6 and converts with a fixed rate                                                                                                                                                                 | Every confidential amount is a `euint64` with at most 6 decimals                            |
| Unwrapping is two steps: `unwrap` then `finalizeUnwrap` with the network's decryption proof                                                                                                                                                                         | Unshield shows a short "Unshielding…" wait, then completes                                  |
| Chainlink BNB/USD, BTC/USD and ETH/USD feeds on BSC testnet return fresh prices (updated 2026-12-25 and 2026-12-26)                                                                                                                                                 | Swaps use real market prices for these three                                                |
| Testnet WBNB (`0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd`) exists                                                                                                                                                                                                  | BNB is shielded by wrapping native test BNB, not by a fake BNB token                        |
| Chainlink on BSC testnet has crypto feeds and gold (XAU/USD), but no stock feeds                                                                                                                                                                                    | Stock prices need another source                                                            |
| Pyth has live feeds for US stocks and ETFs (AAPL, TSLA, NVDA, MSFT, AMZN, GOOGL, META, COIN, NFLX, SPY, QQQ and more) and a contract on BSC testnet (`0x5744Cbf430D99456a0A8771208b674F27f8EF0Fb`); its price service now answers "unauthorized" without an API key | Live stock prices need a Pyth API key held by TintSwap                                      |
| Users need native test BNB for every transaction fee; the official BNB Chain faucet gives it, behind its own checks                                                                                                                                                 | TintSwap adds its own small fee drip, funded by us, and keeps a link to the official faucet |

## Options considered

### Where the tokens come from

- **Wrap only existing test tokens.** Only `USDCMock` and WBNB exist and can be obtained freely; USDT, BTC, ETH and stocks would be missing.
- **Deploy our own test tokens for what is missing, and reuse what exists.** Full set, faucet under our control, and Zama's official `cUSDCMock` stays the USDC everyone shares.

### Swap design

- **Zama's swap design (market makers bidding in an auction).** More realistic, far too much for five days, and it needs market makers.
- **A pool that trades at a published price.** The pool holds confidential reserves we seed; a swap pays out at the current price. Amounts stay encrypted end to end; the price is public, as on any exchange.
- **A constant-product pool (Uniswap v2 style) over encrypted reserves.** The price depends on reserves, so either reserves are public, which leaks every trade's size, or the math needs encrypted division, which is not available. Rejected.

### Prices

- **Prices we set by hand.** Always available, but not real.
- **Live prices everywhere: Chainlink for crypto and gold, Pyth for stocks.** Real market prices for every token; USDT and USDC at 1. Stocks fall back to a price we publish only if Pyth is unavailable.

### Upgradeability

- **Everything immutable.** Simplest, but any fix means new addresses, breaking every team that built on us.
- **Tokens and wrappers immutable; faucet and swap pool behind UUPS proxies.** Token addresses never change; the parts with logic can be fixed without moving.

## Decision

### Token set

Every token here is a test token with no money value. Prices are real market prices, used only as exchange rates inside TintSwap. Only USDC and its confidential version, and plain test BNB, exist today; every other confidential token in this table is new.

| Shown as    | Public token                                                                                    | Decimals | Source                             | Confidential token  | Price             |
| ----------- | ----------------------------------------------------------------------------------------------- | -------- | ---------------------------------- | ------------------- | ----------------- |
| USDC        | `USDCMock` (Zama)                                                                               | 6        | Zama's open mint                   | `cUSDCMock` (Zama)  | 1 USD             |
| USDT        | `tUSDT` "Test Tether USD"                                                                       | 6        | our faucet                         | `ctUSDT`            | 1 USD             |
| BTC         | `tBTC` "Test Bitcoin"                                                                           | 8        | our faucet                         | `ctBTC`             | Chainlink BTC/USD |
| ETH         | `tETH` "Test Ether"                                                                             | 18       | our faucet                         | `ctETH`             | Chainlink ETH/USD |
| BNB         | WBNB (testnet)                                                                                  | 18       | native test BNB, wrapped on shield | `cWBNB`             | Chainlink BNB/USD |
| Gold        | `tXAU` "Test Gold"                                                                              | 18       | our faucet                         | `ctXAU`             | Chainlink XAU/USD |
| Stocks      | `tAAPL`, `tTSLA`, `tNVDA`, `tMSFT`, `tAMZN`, `tGOOGL`, `tMETA`, `tCOIN`, `tNFLX` "Test … Stock" | 18       | our faucet                         | `ctAAPL` … `ctNFLX` | Pyth              |
| Index funds | `tSPY`, `tQQQ` "Test … Fund"                                                                    | 18       | our faucet                         | `ctSPY`, `ctQQQ`    | Pyth              |

- On-chain symbols carry a `t` (test) and `ct` (confidential test) prefix, so nobody mistakes them for real assets or for Zama's official `cUSDT`, which pays the hackathon prizes. The app shows the familiar name (USDT, BTC) with a small "Test" tag, and the tint badge on the confidential version.
- Our test tokens are plain OpenZeppelin ERC-20s whose only extra is a mint callable by the faucet. Each confidential token is an OpenZeppelin `ERC7984ERC20Wrapper` over its public token.

### Token icons

- Icons for USDT, USDC, BTC, ETH and BNB come from `spothq/cryptocurrency-icons` (CC0, public domain), as SVG, stored in `apps/web/public/tokens/` and served by our own app: fast, always available, no outside requests, allowed by our security headers.
- A confidential token uses its public token's icon with the tint badge from the UI direction, so cUSDT is instantly recognisable as USDT.
- Stocks get a monogram tile (the ticker on a coloured square), not company logos, so the test tokens never suggest the companies are involved.
- We publish a token list at `/tokenlist.json` in the standard token-list format with `logoURI` for every token, plus `extensions.underlying` as in Zama's list. Wallets and other teams' apps that read token lists show our names and icons automatically.

### Faucet (`TintFaucet`, UUPS)

- Claim a fixed amount of any test token once per address per token every 24 hours: 1,000 USDT, 0.05 BTC, 1 ETH, 10 of each stock, fund and gold token; USDC through Zama's mint.
- **Fee drip:** an address with almost no test BNB can claim a small amount once (0.005 test BNB, enough for dozens of transactions), from a balance we top up from the official faucet. A daily total cap stops bots from emptying it; when it is empty the screen links to the official faucet.
- **Claim straight to confidential:** one call mints and wraps, so a new user has a hidden balance after a single confirmation.
- Events per claim; custom errors for a claim before the cooldown ends; the owner can change amounts and cooldown.

### Shield and unshield

- Shield uses each wrapper's `wrap`, after an approval (or `transferAndCall` where available, to save a step). Shielding BNB goes through a small helper that wraps native test BNB to WBNB and then to `cWBNB` in one transaction.
- Unshield calls `unwrap`, then the app fetches the decryption proof and calls `finalizeUnwrap`; the user sees one action with a short wait.

### Swap pool (`TintSwapPool`, UUPS)

- Holds encrypted reserves of every confidential token, seeded by the owner. Anyone can add to a reserve; only the owner withdraws.
- `swap(tokenIn, tokenOut, encryptedAmountIn, proof, minPriceTimestamp)`:
  1. Pull the encrypted amount from the user with `confidentialTransferFrom` and use **the amount that actually arrived**.
  2. Read both prices (Chainlink or published), revert if either is older than the freshness limit, and compute `amountOut = amountIn × priceIn ÷ priceOut`, adjusted for decimals, in `euint128` so it cannot overflow, with a 0.3% fee kept in the pool.
  3. If the encrypted reserve of `tokenOut` is too small, `FHE.select` pays out zero and returns the input, so the swap never reveals the reserve size by reverting.
  4. Send `amountOut` with `confidentialTransfer`, update both reserves, grant the user access to their own result, emit `Swapped(user, tokenIn, tokenOut)` with no amounts.
- What anyone can see: who swapped, which two tokens, when, and the public prices. What nobody but the user can see: how much went in or came out. The reserves are encrypted too, so their changes reveal nothing.
- A slippage limit is not needed in the usual sense because the price is fixed at execution; the user's `minPriceTimestamp` stops a swap from running on a price older than the one they saw.

### Price source (`TintPrices`, UUPS)

- One contract the pool reads: Chainlink feed for BNB, BTC, ETH and gold, a fixed 1 USD for USDT and USDC, and Pyth for stocks and funds. The app fetches a fresh signed Pyth price with its API key and sends it with the swap, which updates Pyth's contract in the same transaction (a small Pyth fee in test BNB). If Pyth is unavailable, the owner's published price, with its timestamp, is used instead. Prices are normalised to 8 decimals.

### Send

- No new contract. Send is each confidential token's own `confidentialTransfer` to any address. The recipient can reveal the amount; everyone else sees only that a transfer happened between two addresses.

### Zama setup and tooling

- `@fhevm/solidity` 0.14.9 with `ZamaBscConfig`; Hardhat 2 with `@fhevm/hardhat-plugin` 0.4.2 for mock tests; OpenZeppelin `contracts`, `contracts-upgradeable` and `hardhat-upgrades` as in Busted; ERC-7201 storage for the UUPS contracts.
- Coverage (95% lines, 90% branches), Slither and the upgrade-safety check join CI in this change, as in Busted.
- Deploy tasks write the addresses to `packages/contracts/deployments/bsc-testnet.json`, which the app and the token list read; no address is typed by hand.

### Not in this change

Confidential vaults, limit orders, liquidity provision by users, and registration in Zama's official registry, which is run by Zama.

## Diagram

```
 native tBNB ──► WBNB ──┐
 USDCMock (Zama mint) ──┤                    ┌─────────────────────┐
 tUSDT tBTC tETH ◄── TintFaucet (UUPS)       │  TintPrices (UUPS)  │
 tAAPL tTSLA tNVDA ─────┤   claim / claim    │  Chainlink BNB BTC  │
                        │   confidential     │  ETH; 1 USD stables;│
                        ▼                    │  published stocks   │
          ERC7984ERC20Wrapper per token      └──────────┬──────────┘
      cUSDCMock ctUSDT ctBTC ctETH cWBNB ct…            │ price
             │ shield ▲ unshield (2 steps)              ▼
             │                              ┌─────────────────────┐
             ├── confidentialTransfer ─────►│ TintSwapPool (UUPS) │
             │   (send to anyone)           │ encrypted reserves  │
             ◄────── encrypted amount out ──┤ Swapped(user,in,out)│
                                            └─────────────────────┘
 Public sees: addresses, tokens, time, prices.  Hidden: every amount and reserve.
```

## Consequences

- Other teams get six more confidential tokens, real prices for three of them, a faucet, a swap and a token list with icons, all on BSC testnet.
- We depend on a `next`-tagged Zama release and on OpenZeppelin's 0.5.3 building against it; the spike in the plan's first step settles this before any other work.
- The pool can run dry for one token if many users swap the same way; the owner tops it up from the faucet mint, and a dry pool returns the input instead of failing.
- Testnet price feeds can stall or drift from the real market; the freshness limit stops swaps on that pair rather than trading at a stale price.
- Live stock prices depend on a Pyth API key, kept as a server-side secret and fetched through our own API route, never shipped to the browser.
- The fee drip costs us test BNB from the official faucet, so its daily cap stays small.
- Packages added: `@fhevm/solidity` 0.14.9, `@fhevm/hardhat-plugin` 0.4.2, `@fhevm/mock-utils` 0.4.2, `@openzeppelin/confidential-contracts` 0.5.3, `@openzeppelin/contracts` and `contracts-upgradeable` 5.7.0, `@openzeppelin/hardhat-upgrades` 3.9.1, `@chainlink/contracts` and `@pythnetwork/pyth-sdk-solidity` for the price interfaces, and Hardhat 2 with its toolbox, all pinned.

## Verification

- Mock tests for every function and revert path, including: a swap with an insufficient balance moves nothing; a swap the pool cannot cover returns the input; a stale price reverts; the wrong account cannot read another user's balance or swap result; faucet cooldown; two-step unshield.
- A full run on BSC testnet with a fresh wallet: claim confidential USDT, swap to BTC, send BTC to a second wallet, reveal it there, unshield, and confirm on the explorer that no amount appears in any transaction or event.

## Amendment, 2026-12-26: spike result and toolchain

The compile spike ran before any contract work, outside the repository:

- `@fhevm/hardhat-plugin` 0.4.2 (Hardhat 2) refuses `@fhevm/solidity` 0.14.9: it rejects the new `ZamaConfig.sol`. Zama's official Hardhat template (updated 2026-12-16) has moved to **Hardhat 3** with `@fhevm/hardhat-plugin-v3` 0.14.x, viem and `node:test`.
- On that stack, `@openzeppelin/confidential-contracts` 0.5.3 resolves to the same `@fhevm/solidity` 0.14.9 and compiles. A mock test passed: wrap, confidential transfer, owner-only reveal, the swap's `euint128` price math, and the zero payout when the reserve is too small. It also confirmed that wrapping less than one confidential unit rounds down to zero, and that a transfer larger than the balance moves zero.
- `@openzeppelin/hardhat-upgrades` 4.1.0 supports Hardhat 3 with viem, so the UUPS plan stands.

Toolchain, replacing the Hardhat 2 list above: Hardhat 3, `@fhevm/hardhat-plugin-v3` 0.14.x, `@fhevm/sdk` 0.14.x for tests, viem, `node:test`, Hardhat 3's built-in coverage, `@openzeppelin/hardhat-upgrades` 4.1.0. Contracts inherit `ZamaMultiChainConfig`, which selects the BSC testnet addresses by chain id. Busted's coverage thresholds, Slither and the upgrade-safety check carry over.

## Amendment, 2026-12-26: every contract we write is upgradeable

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-26

The owner asked that the contracts we write be upgradeable, so mistakes, bugs, vulnerabilities and new features can be handled without moving addresses, and that audited code from others is used exactly as published, never edited or worked around.

### Facts

- OpenZeppelin publishes no upgradeable ERC-7984 or wrapper: `@openzeppelin/confidential-contracts-upgradeable` does not exist on npm or GitHub (checked 2026-12-26). Making the confidential tokens upgradeable would mean rewriting OpenZeppelin's audited wrapper, so they stay as published.
- Zama's coprocessor setting is written to storage. Behind a proxy it must be set in `initialize`, as Busted does, not by inheriting `ZamaConfig`.
- Zama's access list is keyed by contract address. A proxy keeps its address through upgrades, so permissions granted to it survive an upgrade.

### Decision

| Contract                                                    | Upgradeable? | How                                                                                                                                                             |
| ----------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TintFaucet`, `TintPrices`, `TintSwapPool`, `BnbShield`     | Yes          | UUPS proxy each                                                                                                                                                 |
| 16 test tokens (`tUSDT` … `tQQQ`)                           | Yes          | One `TestToken` implementation (OpenZeppelin `ERC20Upgradeable`, `AccessControlUpgradeable`), one beacon, a `BeaconProxy` per token: one upgrade fixes them all |
| 16 confidential tokens (`ctUSDT` … `cWBNB`)                 | No           | OpenZeppelin's audited `ERC7984ERC20Wrapper` 0.5.3, unchanged, with only a constructor and `ZamaMultiChainConfig` added in `ConfidentialToken`                  |
| Zama's `USDCMock` and `cUSDCMock`, WBNB, Chainlink and Pyth | Not ours     | Used as they are                                                                                                                                                |

- Upgradeable contracts keep all state in ERC-7201 namespaced storage, call `_disableInitializers()`, expose `version()`, and are owned through `Ownable2Step`. Upgrades go through `@openzeppelin/hardhat-upgrades`, whose storage-layout check runs in CI against the deployed contracts.

### Consequences

- The logic most likely to need a fix (faucet, prices, pool, shield helper) can be fixed in place, and so can the test tokens.
- A confidential token cannot be fixed in place. If one ever had to change, a new wrapper would be deployed and the token list updated. The wrapper is a thin, audited OpenZeppelin contract with nothing of ours in its logic, which keeps that risk small, and its tests cover wrap, unwrap, transfers and wrong-account reads.

## Amendment, 2026-12-28: the swap hides its direction

- **Status:** Proposed
- **Requested by:** markdavid000, 2026-12-28 ("add every change that makes TintSwap stronger … mainnet ready")

The Zama track asks what stays encrypted and who can decrypt it. Version one hid amounts but showed which token went in and which came out, so anyone could see "sold USDT for Tesla". Zama's own swap hides direction too.

### Decision

- `swap(SwapRequest request, bytes proof, bytes[] priceUpdates)` takes a pair in address order (`tokenA < tokenB`) and four encrypted values under one proof: an amount for each side and a minimum output for each side. A one-way trade sends zero on the other side.
- The pool reads both reserves before pulling, pulls both encrypted amounts, prices both directions, and fills each one only if its quote is covered by the reserve and meets its encrypted minimum. A leg that does not fill gives its input back.
- Each side's payout is at most that reserve before the swap, and each refund is at most what arrived, so their sum is at most the pool's balance and cannot overflow `euint64`.
- Every swap sends one confidential transfer of each token back to the user and emits `Swapped(user, tokenA, tokenB)`. A buy and a sell are identical on chain. A test asserts this.
- A public `deadline` replaces `quotedAt`; slippage is now the encrypted minimum, as in Uniswap's "max slippage".
- Users make the pool an operator on both tokens of a pair, the same one-time step for buys and sells.
- `ITintPrices.currentPrice(token)` returns only the price, for the pool. `priceOf` keeps the timestamp for screens.
- `TintFaucet.claimMany(tokens, confidential)` claims up to 20 drops in one transaction, so a new user starts with every test token in one step.

### Cost

One two-sided swap measured 7,636,512 HCU in total with a depth of 2,957,032, against the protocol's 20,000,000 and 5,000,000 per-transaction limits. A test keeps it under both.

### Consequences

- Observers see who used which pair and when, never the direction, size, slippage limit or result.
- A swap does roughly twice the encrypted work of version one.
- Prices still come from public oracles, so the pool carries the usual oracle risk: trades against a price that has not caught up with the market. The per-source freshness limits, the 0.3% fee and pausing limit it.

## Amendment, 2026-12-28: every price comes from Pyth, at most a minute old

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-28, in chat ("Yes I approve Pyth")

The previous amendment left the pool exposed to stale prices. Bitcoin and Ether read Chainlink with a two-day freshness limit, BNB and gold two hours, and stocks four days. Chainlink on BSC testnet updates only on deviation (the BTC/USD round was 298 seconds old when checked), so a trader who knows the market price could trade against an older one. Pyth's price service, checked on 2026-12-28 at 13:55 UTC with TintSwap's key, returned BTC, ETH, BNB, XAU and TSLA prices published within the last second, with confidence intervals between 0.004% and 0.07% of the price.

### Decision

- Every non-dollar token prices from Pyth: BTC, ETH, BNB, gold and every stock. USDT and USDC keep their fixed $1.
- Each swap carries the latest signed Pyth update, fetched by the app and applied in the same transaction. Pyth stores an update only when it is newer than the stored one, so nobody can roll a price back.
- A Pyth price is used only when it is at most `maxAge` seconds old, and `maxAge` is capped at `MAX_PRICE_AGE` (120 seconds). Every Pyth token is configured at 60 seconds.
- A Pyth price is used only when its confidence interval is at most 1% of the price (was 5%).
- When no usable price exists, the price read reverts with `PriceUnavailable` and the swap does not happen. The owner-published fallback price is removed: a manual price is a stale price by another name.
- Chainlink is removed: `setChainlinkSource`, `IAggregatorV3`, `MockChainlinkFeed`, the `Chainlink` source kind, the `ChainlinkSourceSet` event, `setPublishedPrice`, `PricePublished` and `NotPythSource` all go.
- `setPythSource` rejects a `maxAge` of zero or above `MAX_PRICE_AGE` with `InvalidMaxAge`.

### Consequences

- A trader can still pick any published price inside the last minute, never an older one than the newest anyone has applied. Against a 0.3% fee, one minute of movement rarely pays.
- Stock and gold swaps pause when their markets stop publishing, such as at weekends. The app shows when they will trade again. Crypto pairs trade at all times.
- Every swap touching a Pyth token pays Pyth's update fee in test BNB; the app quotes it with `pythUpdateFee` and the pool refunds any excess.
- The demo video and judging walkthroughs should use crypto pairs, or stocks during market hours.
