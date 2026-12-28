# Contracts plan

## 1. Scope

The Solidity contracts behind TintSwap: test tokens, confidential tokens, the faucet with its fee drip, the BNB shield helper, the price source and the confidential swap pool, with their tests, CI gates, deploy and seed tasks, and the token list. Implements [ADR-2026-12-26-contracts](../adr/ADR-2026-12-26-contracts.md) (accepted, with its toolchain amendment and its amendment making every contract we write upgradeable).

Out of scope: the web screens (next plan, built on the addresses and ABIs this plan exports), confidential vaults, registration in Zama's registry.

Target: contracts merged to `dev` and deployed to BSC testnet by 2026-12-28, leaving 2026-12-28 to 2026-12-31 for the screens.

## 2. Files

All under `packages/contracts/` unless stated. One contract per file, OpenZeppelin naming.

```
packages/contracts/
├── package.json                      @tintswap/contracts, Hardhat 3, "type": "module"
├── hardhat.config.ts                 Zama plugin v3, viem toolbox, bscTestnet network from keystore variables
├── tsconfig.json
├── contracts/
│   ├── tokens/
│   │   ├── TestToken.sol             upgradeable ERC-20 behind a beacon, set decimals, mint by MINTER_ROLE only
│   │   └── ConfidentialToken.sol     OZ ERC7984ERC20Wrapper 0.5.3 unchanged + ZamaMultiChainConfig, not upgradeable
│   ├── TintFaucet.sol                UUPS: daily claims, claim-to-confidential, fee drip
│   ├── BnbShield.sol                 UUPS: native test BNB → WBNB → cWBNB in one call
│   ├── TintPrices.sol                UUPS: Chainlink, fixed, Pyth and published prices, 8 decimals
│   ├── TintSwapPool.sol              UUPS: encrypted reserves, swap at listed prices
│   ├── interfaces/
│   │   ├── ITintFaucet.sol           events, errors, external functions
│   │   ├── ITintPrices.sol
│   │   ├── ITintSwapPool.sol
│   │   ├── IMintable.sol             mint(address,uint256), for TestToken and Zama's USDCMock
│   │   └── IWBNB.sol                 deposit(), withdraw(uint256)
│   ├── libraries/
│   │   └── SwapMath.sol              price ratio and fee as plaintext scalars
│   └── mocks/
│       ├── MockChainlinkFeed.sol     settable answer and timestamp
│       ├── MockPyth.sol              settable price, fee and timestamp, Pyth interface
│       ├── MockWBNB.sol              WBNB for local tests
│       ├── MockUSDCMock.sol          open-mint 6-decimal token standing in for Zama's USDCMock
│       ├── TintSwapPoolV2Mock.sol    upgrade test only
│       └── TestTokenV2Mock.sol       beacon upgrade test only
├── config/
│   ├── tokens.ts                     the token table: names, symbols, decimals, faucet drops, price source
│   └── networks.ts                   BSC testnet addresses: Zama USDCMock and cUSDCMock, WBNB, Chainlink feeds, Pyth
├── tasks/
│   ├── deploy.ts                     deploys everything, wires roles, writes deployments/bsc-testnet.json
│   ├── seed.ts                       mints, shields and funds the pool's reserves with encrypted amounts
│   ├── prices.ts                     publishes stock fallback prices
│   └── upgrade.ts                    validates and upgrades one UUPS proxy or one beacon
├── scripts/
│   ├── export.mjs                    ABIs + addresses → src/generated, consumed by the web app
│   ├── tokenlist.mjs                 deployments + config → apps/web/public/tokenlist.json
│   ├── check-coverage.mjs            from Busted
│   └── slither.sh                    from Busted
├── deployments/bsc-testnet.json
└── test/
    ├── fixtures.ts                   deploys mocks, tokens, wrappers and proxies; returns clients and contracts
    ├── helpers.ts                    encrypt, decrypt, time travel
    └── unit/                         one file per contract, section 6
```

Other files that change:

- `apps/web/public/tokens/`: SVG icons for USDT, USDC, BTC, ETH, BNB from `spothq/cryptocurrency-icons` (CC0), with the licence noted in `apps/web/public/tokens/README.md`.
- `apps/web/public/tokenlist.json`: generated.
- `.github/workflows/ci.yml`: contracts job (compile, solhint, tests), coverage, Slither, upgrade safety, all feeding `quality`, as in Busted.
- `knip.ts`, `pnpm-workspace.yaml` (build approvals), `.prettierrc.json` (Solidity plugin), `CONTRIBUTING.md` and `AGENTS.md` (contracts commands), `docs/architecture.md` (the contracts package is now real).

## 3. Interfaces

All amounts in confidential base units (6 decimals for every confidential token) unless named `underlying`. Prices are `uint64` with 8 decimals.

### TestToken

- `initialize(name, symbol, decimals, admin)`; `mint(address to, uint256 amount)` with `MINTER_ROLE`.

### ConfidentialToken

- `constructor(IERC20 underlying, name, symbol)`; everything else exactly as OpenZeppelin's `ERC7984ERC20Wrapper` 0.5.3: `wrap`, `unwrap`, `finalizeUnwrap`, `confidentialTransfer`, `confidentialTransferFrom`, `setOperator`, `confidentialBalanceOf`, `rate`, `underlying`, `decimals`.

### TintFaucet

- `claim(address token)`: mints the token's drop to the caller.
- `claimConfidential(address token)`: mints the drop to the faucet, wraps it to the caller.
- `claimFeeDrip()`: sends the fee drip in native test BNB.
- `nextClaimAt(address user, address token) view returns (uint64)`; `feeDripUsed(address user) view returns (bool)`.
- Owner: `setDrop(token, wrapper, underlyingAmount)`, `removeDrop(token)`, `setCooldown(seconds)`, `setFeeDrip(amount, dailyCap, maxRecipientBalance)`, `withdrawNative(to, amount)`.
- `receive()` accepts funding for the drip.
- Events: `Claimed(user, token, underlyingAmount, confidential)`, `FeeDripped(user, amount)`, `DropSet(token, wrapper, amount)`, `DropRemoved(token)`, `CooldownSet(seconds)`, `FeeDripSet(amount, dailyCap, maxRecipientBalance)`, `Funded(from, amount)`.
- Errors: `TokenNotListed(token)`, `ClaimTooSoon(token, nextAt)`, `FeeDripAlreadyUsed()`, `FeeDripBalanceTooHigh(balance)`, `FeeDripDailyCapReached()`, `FeeDripEmpty()`, `NativeTransferFailed()`.

### BnbShield

- `shield() payable`: deposits `msg.value` to WBNB, wraps to `cWBNB` for the caller. Error `NothingToShield()`.

### TintPrices

- `priceOf(address confidentialToken) view returns (uint64 price, uint64 updatedAt)`.
- `updatePyth(bytes[] calldata updates) payable`: forwards to Pyth with its fee; refunds the rest.
- `pythUpdateFee(bytes[] calldata updates) view returns (uint256)`.
- Owner: `setChainlinkSource(token, feed, maxAge)`, `setFixedSource(token, price)`, `setPythSource(token, priceId, maxAge)`, `setPublishedPrice(token, price)`.
- A Pyth source falls back to the published price when Pyth has no price younger than `maxAge`; `priceOf` reverts only when neither is usable.
- Events: `SourceSet(token, kind)`, `PricePublished(token, price)`. Errors: `NoSource(token)`, `PriceUnavailable(token)`, `InvalidPrice(token)`, `RefundFailed()`.

### TintSwapPool

- `swap(address tokenIn, address tokenOut, externalEuint64 amountIn, bytes calldata proof, uint64 quotedAt, bytes[] calldata priceUpdates) payable returns (euint64 amountOut)`:
  1. reject unlisted or identical tokens; apply `priceUpdates` through `TintPrices.updatePyth` when not empty;
  2. read both prices, revert if either `updatedAt < quotedAt`;
  3. pull `amountIn` with `confidentialTransferFrom` (the caller has set the pool as operator) and continue with the amount actually transferred;
  4. `out = amountIn × priceIn × (10000 − feeBps) ÷ (priceOut × 10000)` in `euint128`, then back to `euint64`;
  5. `enough = out ≤ reserve[tokenOut]`; `payOut = select(enough, out, 0)`; `refund = select(enough, 0, amountIn)`;
  6. update both reserves, transfer `payOut` and `refund` to the caller, grant the caller access to `payOut`, emit `Swapped(user, tokenIn, tokenOut)`.
- `fund(address token, externalEuint64 amount, bytes proof)`: anyone adds to a reserve.
- Owner: `listToken(token)`, `delistToken(token)`, `setFeeBps(bps)` (at most 100), `withdraw(token, externalEuint64 amount, bytes proof, address to)`.
- Views: `isListed(token)`, `listedTokens()`, `feeBps()`, `reserveOf(token)` returns the handle, readable by the owner only.
- Events: `TokenListed(token)`, `TokenDelisted(token)`, `Swapped(user, tokenIn, tokenOut)`, `Funded(token, from)`, `Withdrawn(token, to)`, `FeeSet(bps)`. No event carries an amount.
- Errors: `TokenNotListed(token)`, `SameToken()`, `PriceOlderThanQuote(token)`, `FeeTooHigh(bps)`.

### Storage and upgrades

- Every contract we write is upgradeable. `TintFaucet`, `TintPrices`, `TintSwapPool` and `BnbShield` sit behind their own UUPS proxy. `TestToken` has one implementation and one `UpgradeableBeacon`, with a `BeaconProxy` per token. `ConfidentialToken` is OpenZeppelin's audited wrapper, deployed directly and not upgradeable.
- All state lives in ERC-7201 namespaced storage `tintswap.storage.<Contract>`. Every implementation calls `_disableInitializers()` in its constructor and exposes `version()` returning `"1.0.0"`. `initialize` sets the owner (`Ownable2StepUpgradeable`), Zama's coprocessor through `FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig())` (local config on chain 31337), and everything else. `_authorizeUpgrade` and beacon upgrades are owner-only.

## 4. State

No web state in this plan. The deploy file `deployments/bsc-testnet.json` holds every address, the deploy block and each proxy's implementation; `scripts/export.mjs` turns it and the ABIs into typed exports for the web app.

## 5. Wording

No user-facing text in this plan. Token display names for the app and token list: "USDT", "USDC", "Bitcoin", "Ether", "BNB", "Gold", "Apple", "Tesla", "Nvidia", "Microsoft", "Amazon", "Alphabet", "Meta", "Coinbase", "Netflix", "S&P 500 fund", "Nasdaq 100 fund"; on-chain names as in the ADR ("Test Tether USD", "Confidential Test USDT").

## 6. Tests

Mock FHEVM through `@fhevm/hardhat-plugin-v3`, `node:test`, viem.

- **TestToken:** decimals; mint by minter; mint by anyone else reverts.
- **ConfidentialToken:** wrap rounds to 6 decimals and refunds dust; confidential transfer; a transfer above the balance moves zero; unwrap and finalize return the underlying; only the owner can read a balance.
- **TintFaucet:** claim and claim-to-confidential for each kind of token, including the USDCMock path; cooldown per token and its exact boundary; unlisted token; owner-only setters and their events; fee drip success, second claim, balance too high, daily cap and its reset the next day, empty balance; funding and withdrawal; upgrade keeps state.
- **BnbShield:** shields exact value; zero value reverts.
- **TintPrices:** each source kind; Chainlink stale and negative answers; Pyth fresh, stale with fallback, stale without fallback; decimal normalisation for 8 and 18-decimal feeds; `updatePyth` pays the fee and refunds; owner-only setters.
- **TintSwapPool:** a swap at known prices pays the exact amount after the fee; the user can read their result and another account cannot; an amount above the user's balance swaps nothing; a reserve too small returns the input and pays nothing; reserves change by exactly the swapped amounts; quote older than the price reverts; unlisted and identical tokens revert; a swap with Pyth updates pays the fee; fund and withdraw; owner-only functions; fee cap; `Swapped` has no amount; upgrade keeps reserves.
- **Upgrades:** a beacon upgrade changes every test token at once and keeps balances and roles; a UUPS upgrade keeps state; no one but the owner can upgrade; a second `initialize` reverts; the storage-layout check passes.
- **Coverage:** 95% lines and 90% branches on `contracts/` outside `mocks/`, enforced in CI.
- **BSC testnet run** (on demand, after deploy): claim confidential USDT, swap to BTC, send to a second wallet, reveal there, unshield; check on the explorer that no transaction or event shows an amount.

## 7. Deploy and seed

1. The owner stores a deployer key in Hardhat's keystore (`pnpm --filter @tintswap/contracts exec hardhat keystore set BSC_TESTNET_MNEMONIC`) and funds it from the official faucet. No key is ever in a file or the chat.
2. `deploy` creates the test tokens, wrappers, `BnbShield`, `TintPrices`, `TintFaucet` and `TintSwapPool`; grants the faucet `MINTER_ROLE`; sets drops, sources and listings; writes `deployments/bsc-testnet.json`.
3. `seed` mints large underlying balances to the deployer, wraps them, encrypts amounts through Zama's relayer and funds each reserve; Zama's USDCMock is minted through its open mint.
4. `export` and `tokenlist` regenerate the web inputs; the deploy file and token list are committed in the same pull request.

## 8. UI

None in this plan.

## 9. Removal

Nothing is replaced. The spike lived outside the repository and is not carried over.

## 10. Order of work

1. Package, config, CI jobs and the token contracts with tests.
2. Prices, then faucet and shield helper, then the pool, each test-first.
3. Coverage, Slither and upgrade checks green; release note.
4. Pull request into `dev`. After merge, the owner runs or approves deploy and seed on BSC testnet, then the testnet run.

## 11. Changes during the build

- **Scripts, not tasks.** Hardhat 3 runs `scripts/*.ts` with `hardhat run`, so `deploy.ts`, `seed.ts`, `tokenlist.ts` and `validate-upgrades.ts` live in `scripts/`. The deploy script records each step in `deployments/<network>.json` and resumes from there if a testnet call fails.
- **No `SwapMath` library.** The swap's price maths is three lines in `TintSwapPool._settle`, so a library added nothing.
- **Reserves are the pool's balances.** The pool reads its own confidential balance of each token instead of keeping a second encrypted ledger. Anyone can add to a reserve with a normal confidential transfer or by wrapping straight to the pool, so `fund` was dropped. `shareReserve` lets the owner read a reserve. The overflow check compares the payout with the reserve in 128 bits before narrowing.
- **Seeding needs no encryption.** `seed.ts` wraps test tokens straight into the pool, so it needs neither the relayer nor encrypted inputs.
- **Chainlink interface.** A five-function `IAggregatorV3` replaces `@chainlink/contracts`, whose 2.0.0 release pulls in several chains' contract packages from GitHub.
- **Events carry handles, never amounts.** To satisfy Slither's unused-return check, `ClaimedConfidential`, `Shielded`, `Withdrawn` and `ReserveShared` carry the encrypted handle the call returned. A handle reveals nothing without access.
- **Price safety.** Pyth prices whose confidence band is wider than 5% of the price, and Chainlink rounds that are incomplete, are treated as unavailable.
- **Pause.** The faucet, shield and pool can be paused by the owner.
- **Pyth entitlements.** The current Pyth plan serves only TSLA and QQQ. The other stocks run on the published fallback price until the plan grows, with no code change.
- **Coverage.** Hardhat 3's coverage reports lines, not branches, so the gate is 95% of lines per contract. Every contract we wrote is at 100%.
- **Pair swap, 2026-12-28.** Section 5's single-direction `swap` is replaced by the pair swap in the contracts ADR's 2026-12-28 amendment: `swap(SwapRequest, proof, priceUpdates)` with encrypted amounts and minimums for both sides, a public deadline instead of `quotedAt`, and `Swapped(user, tokenA, tokenB)`. `TintFaucet.claimMany` and `ITintPrices.currentPrice` were added with it.
