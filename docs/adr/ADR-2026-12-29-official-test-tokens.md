# ADR-2026-12-29: Hidden versions of BNB Chain's official test tokens

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-29
- **Companion:** [ADR-2026-12-29-official-test-tokens-for-dummies.md](ADR-2026-12-29-official-test-tokens-for-dummies.md)

## Context

- TintSwap's 13 faucet tokens are our own: `TestToken` beacon proxies we can mint (tUSDT, tBTC…), plus Zama's `USDCMock`. Their hidden versions are `ConfidentialToken` wrappers (OpenZeppelin `ERC7984ERC20Wrapper`). Minting is what makes the faucet and the pool's reserves possible.
- BSC testnet already has official test tokens, handed out by the BNB Chain faucet. Checked on chain (symbol and decimals read with `eth_call`), all 18 decimals:

  | Symbol | Address                                      |
  | ------ | -------------------------------------------- |
  | USDT   | `0x337610d27c682E347C9cD60BD4b3b107C9d34dDd` |
  | USDC   | `0x64544969ed7EBf5f083679233325356EbE738930` |
  | BTCB   | `0x6ce8dA28E2f864420840cF74474eFf5fD80E65B8` |
  | ETH    | `0xd66c6B4F0be8CE5b39D52E0Fd1344c389929B378` |
  | DAI    | `0xEC5dCb5Dbf4B114C9d0F65BcCAb49EC54F6A0867` |
  | BUSD   | `0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee` |
  | XRP    | `0xa83575490D7df4E2F47b7D38ef351a2722cA45b9` |

- None of them has a confidential version. The only confidential token on BSC testnet today besides ours is Zama's `cUSDCMock`.
- Teams testing on BSC already hold these tokens. They can't use our tUSDT in their place, and today they have nowhere to make theirs private.
- We can't mint them, so they can't have faucet drops or pool reserves.

## Options considered

### Option A: leave them out

No work. TintSwap stays a closed set of its own tokens, and the people who already hold BSC test tokens get nothing from us.

### Option B: wrap them for shield, unshield and send only

Deploy one `ConfidentialToken` wrapper per official token: the same audited OpenZeppelin contract we already deploy 14 times, with no new Solidity. Users shield what they hold, send it privately, reveal their own balance and unshield. No faucet drop and no pool listing. About 7 deployments, roughly 0.02 test BNB in fees.

### Option C: wrap them and list them in the pool

Swapping would need reserves of tokens we can only get in small daily amounts from the official faucet. Prices would be wrong or swaps would fail almost at once. Rejected.

## Decision

Option B.

- `packages/contracts/config/tokens.ts` gains `origin: "official"` with a fixed `address`, `drop: null` and no seed. Hidden names follow Zama's naming: `Confidential BNB Chain USDT` / `cUSDT`, and likewise `cUSDC`, `cBTCB`, `cETH`, `cDAI`, `cBUSD` and `cXRP`.
- `deploy.ts` deploys a wrapper for each official token, resumable like the rest, and skips the price, faucet and pool steps for them. The owner runs it (`pnpm deploy:bsc-testnet`). The addresses go into `deployments/bscTestnet.json` and the exports.
- Web:
  - `config/tokens.ts` marks each token `swappable: boolean` and `source: "tintswap" | "bnb-chain"`.
  - The swap picker shows only swappable tokens.
  - The shield and send pickers show both groups, under "TintSwap" and "BNB Chain".
  - Where a wallet holds none of an official token, it links to `OFFICIAL_FAUCET_URL`.
  - Official tokens are shown as "BNB Chain USDT" and so on, so nobody confuses them with tUSDT.
- The token list file and the developers page list them under "BNB Chain test tokens".
- No prices are needed: shield and send don't value amounts. Where a USD value would show, it is left out for these tokens, not faked.

## Diagram

```
BNB Chain faucet ──► user wallet (USDT, BTCB, ETH…)
                          │  approve + wrap
                          ▼
              ConfidentialToken wrapper (cUSDT…)  ◄── deployed by deploy.ts, no admin
                          │  confidentialTransfer (amount hidden)
                          ▼
                     another wallet ──► unwrap ──► USDT back
TintSwapPool, TintFaucet, TintPrices: untouched; official tokens are never listed
```

## Consequences

- Better:
  - TintSwap becomes infrastructure anyone on BSC testnet can use with the tokens they already have.
  - It adds 7 confidential tokens to the chain; Zama's `cUSDCMock` is the only other one today.
  - It's a strong point for the judges and the pitch video.
- Costs:
  - 7 more wrappers to deploy, about 0.02 test BNB.
  - Pickers gain a group and a swappable flag.
  - Shield and send must handle tokens with no price.
- Wrappers are not upgradeable. They are OpenZeppelin's audited contract, used as is, with no owner and nothing to change, the same as our existing 14.
- No packages added or removed. No contract storage or interface changes to the pool, faucet, prices or BNB shield.
- If an official token's address ever changes, its wrapper goes stale. The deploy record stores the underlying, and the developers page shows it.

## Verification

- Hardhat: a local test deploys a wrapper over a plain ERC-20 standing in for an official token, then wraps, sends confidentially, checks the wrong account can't read the balance, and unwraps.
- Hardhat: `deploy.ts` on a local network skips price, faucet and pool steps for `official` tokens.
- Vitest: the swap picker leaves official tokens out; the shield and send pickers group them; the official faucet link shows when a wallet holds none.
- On BSC testnet: after deploy, read each wrapper's `underlying()` and `symbol()`. Then, with the owner's wallet, claim official USDT from the BNB Chain faucet, shield 1, send it hidden to a second wallet, and unshield there.
