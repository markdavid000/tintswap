---
date: 2026-12-26
branch: feat/contracts
base: dev
scenario-impact: none
---

# TintSwap's contracts: test tokens, faucet, shield, prices and the confidential swap pool

The contracts behind TintSwap are written, tested and ready to deploy to BSC testnet. Nothing changes on screen yet; the screens come next and use these contracts.

## Changes

- New `packages/contracts` package on Hardhat 3 with Zama's `@fhevm/hardhat-plugin-v3`, viem and `node:test`.
- `TestToken`: upgradeable test token behind one beacon, so a single upgrade fixes all 12 TintSwap tokens (t for TintSwap, ct for Confidential TintSwap).
- `ConfidentialToken`: OpenZeppelin's audited `ERC7984ERC20Wrapper` 0.5.3, unchanged, for every test token and WBNB. Zama's `cUSDCMock` is reused for USDC.
- `TintPrices` (UUPS): a fixed 1 USD for USDT and USDC, and Pyth for everything else: BTC, ETH, BNB, SOL, XRP, DOGE, gold, silver, the euro, Tesla and the QQQ and VOO funds. Every swap carries a fresh Pyth update; a price older than 60 seconds or with a confidence band wider than 1% is refused. These are the feeds TintSwap's Pyth key can read.
- `TintFaucet` (UUPS): daily claims per token, one-step confidential claims, up to 20 claims in one transaction, and a one-time fee drip of test BNB for near-empty wallets with a daily cap.
- `BnbShield` (UUPS): test BNB to confidential BNB in one transaction, returning dust.
- `TintSwapPool` (UUPS): swaps a pair of confidential tokens at listed prices minus a 0.3% fee. Amounts, direction and the slippage limit stay encrypted: every swap sends both tokens back and emits the same event whether it buys or sells. A leg the pool cannot cover, or that falls below its encrypted minimum, returns its input. A public deadline limits how late a swap can run.
- Deploy, seed, token list and upgrade-check scripts; the token table and BSC testnet addresses in `config/`.
- Icons for USDT, USDC, BTC, ETH and BNB in `apps/web/public/tokens/` from `spothq/cryptocurrency-icons` (CC0).
- CI: contract coverage (95% of lines per contract), Slither (fails on medium or higher) and OpenZeppelin's upgrade checks, all required by `quality`.
- Prettier formats Solidity with `prettier-plugin-solidity`, as in Busted.

## Removed

- Nothing.

## Verification

- 45 Hardhat tests on the FHEVM mock, every contract we wrote at 100% line coverage. They include tests that other accounts cannot read balances, claims or swap results, that a buy and a sell look identical on chain, and that a two-sided swap stays under the protocol's encrypted computation limits (7.6M of 20M HCU, depth 3.0M of 5M).
- Slither 0.11.4 locally reports no medium or higher issues; CI runs 0.11.6.
- OpenZeppelin's checks pass for every upgradeable contract.
- A full deploy of all 17 tokens and every contract ran on a local chain.
- Not yet verified on BSC testnet: deploy, seed and a real claim, swap and send wait for the owner's deployer key.
