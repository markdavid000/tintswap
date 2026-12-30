# Plan: the TintSwap web app

- **Date:** 2026-12-28
- **Decisions it implements:** [UI and UX direction](../adr/ADR-2026-12-26-ui-direction.md), [contracts](../adr/ADR-2026-12-26-contracts.md) with its 2026-12-28 amendment
- **Requested by:** markdavid000, 2026-12-28 ("build this as a product and not a project")
- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-28

## Goal

A production-quality app on BSC testnet where anyone can get test tokens, shield them, swap them without revealing amount or direction, send them privately, and see their hidden balances, with Uniswap's calm layout and TintSwap's own tint system for hidden amounts. Other teams get addresses, a token list and code to build on.

## Routes

| Route           | Feature            | What it shows                                                                                                                                        |
| --------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`             | `landing` + `swap` | Full-height first screen: headline, the trade card, floating tinted tokens, "Scroll to learn more". Then stats, six product cards, link rows, footer |
| `/swap`         | `swap`             | The trade card on the Swap tab                                                                                                                       |
| `/shield`       | `shield`           | The trade card on the Shield tab: Shield and Unshield, one token, BNB in one step, pending unshields resumed                                         |
| `/send`         | `send`             | The trade card on the Send tab: confidential token, recipient, amount                                                                                |
| `/faucet`       | `faucet`           | One button for every test token, rows per token with claim and next-claim time, the one-time fee top-up                                              |
| `/portfolio`    | `portfolio`        | Total of revealed balances, a table of confidential and public balances, tinted until revealed                                                       |
| `/developers`   | `developers`       | Every address with copy buttons, the token list link, a code sample for using TintSwap tokens and the pool                                           |
| `/how-it-works` | `how-it-works`     | What stays hidden, what stays public, who can reveal what, and how to check a swap on the explorer                                                   |

The trade card's tabs are links (`/swap`, `/shield`, `/send`), as in Uniswap.

## Packages added, each with its first user

| Package                                  | Why                                                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `wagmi`, `viem`, `@tanstack/react-query` | Wallet connection, reads and writes, one cache                                                      |
| `@zama-fhe/react-sdk`, `@zama-fhe/sdk`   | Encrypting inputs, revealing own balances, shield, unshield with its reveal step, confidential send |
| `radix-ui`                               | Accessible dialog, popover, tooltip and switch primitives through shadcn                            |
| `class-variance-authority`, `cn`         | shadcn variants and class merging                                                                   |
| `sonner`                                 | Toasts behind `src/lib/notify.ts`                                                                   |

No animation library: the tint roll and number roll are CSS transforms and opacity.

## Contracts package exports

`packages/contracts/exports/` gains `abis.ts` (generated from artifacts by `scripts/export-abis.mjs`), the token table, and `bscTestnetDeployment` read from `deployments/bscTestnet.json` and checked at import. The app reads every address from there.

## Shared building blocks

- `src/hooks/use-action.ts`: the status model from the standards, ported from Busted.
- `src/hooks/use-reveal-permit.ts`: one wallet confirmation that lets the user reveal balances on every TintSwap token.
- `src/hooks/use-hidden-balance.ts`: a confidential balance as `loading | sealed | revealed | failed`.
- `src/components/shared/tint.tsx`: the tinted glass over a hidden amount, press and hold to reveal (pointer, Space or Enter), rolls back after a few seconds or on blur, fade under reduced motion, text alternative "Hidden amount".
- `src/components/shared/token-picker.tsx`, `token-icon.tsx`, `token-amount-field.tsx`, `trade-card.tsx`.
- Privacy lens: a header switch that tints every amount on screen, kept in session storage through `useSyncExternalStore`.

## Swap flow

1. Pick two tokens and an amount. The quote is computed in the browser from `TintPrices.priceOf` and the fee.
2. Settings popover: max slippage (0.5% default) and deadline (20 minutes).
3. If the pool is not yet an operator on either token, one "Enable" step per token.
4. Review modal with **You see** and **Everyone else sees**.
5. Swap: encrypt both amounts and both minimums in one input, call `swap`, attach Pyth updates for stock tokens.
6. Result revealed for the user; a pool that could not fill it returns the input, and the screen says so after revealing.

## Faucet

Built on 2026-12-29 at `/faucet` (`features/faucet`), with the header link "Faucet":

- **Choosing how:** a Hidden or Visible choice. Hidden (the default) calls `claimConfidential` or `claimMany(…, true)`, so tokens land in the hidden balance ready to swap. Visible calls `claim` or `claimMany(…, false)`.
- **Main button:** "Claim all N tokens" claims every ready token in one confirmation. Each row also has its own Claim, or shows "Ready in 5h 12m", from `nextClaimAt` and a 30-second clock (`useNow`). Without a wallet, every Claim opens the connect dialog; on the wrong network, it switches.
- **Fee top-up**, per [ADR-2026-12-29-auto-top-up](../adr/ADR-2026-12-29-auto-top-up.md) part 3, using `feeTopUp` in `lib/faucet.ts`:
  - it is offered once to a wallet holding no more than 0.002 test BNB;
  - when our faucet is out or today's cap is reached, the panel shows "We can't send test BNB right now. Get some from the official BNB Chain faucet." with a button that opens it;
  - an empty wallet is sent there too, because even the top-up has a fee.
- **Before the wallet opens:** every request is simulated first, so a refusal shows its plain-language reason from `errorCopy.refusals`, such as "You already claimed this token today".
- **Contract data:**
  - `@tintswap/contracts` exports `bscTestnetDeployment` (checked addresses) and `tintFaucetAbi`, generated by `pnpm --filter @tintswap/contracts export-abis`;
  - `AppToken` gains `address`, `confidentialAddress` and `drop`.

## Price chart

Per ADR-2026-12-28-price-chart: `config/chart.ts` (ranges), `chartSymbol` per token in `config/tokens.ts`, `lib/pyth-history.server.ts` and `app/api/history/route.ts` on the server, `lib/price-history.ts` (point reader), and in `features/swap`: `lib/chart.ts` (token choice, shape, formatting), `hooks/use-price-chart.ts` (query, range, pointer, currency) and `components/price-chart.tsx`. The `/swap` page only, from the `xl` width.

## Testing

Vitest and Testing Library for every component and hook with loading, empty, error and success states; exact `bigint` tests for quotes, minimums and formatting. Then a manual end-to-end pass on BSC testnet with an own wallet: claim, shield, swap both ways, send, reveal, unshield.

## Removed

`features/landing/components/landing-hero.tsx` and its test, replaced by the new landing.

## Gasless fee drip

From `ADR-2026-12-29-gasless-fee-drip`, approved 2026-12-29.

- **Contract:** `TintFaucet` 1.1.0.
  - `relayer` is appended to the ERC-7201 struct.
  - `setRelayer` is owner only and emits `RelayerChanged`.
  - `claimFeeDripFor(user)` is relayer only, failing with `NotRelayer` otherwise.
  - `claimFeeDrip()` and `claimFeeDripFor` share `_drip(user)`, so every rule is checked against `user`.
  - Checked against the live 1.0.0 layout with `validateUpgrade` from a copy of the old source.
- **Owner script:** `upgrade-faucet:bsc-testnet` with `RELAYER_ADDRESS`. It checks the owner, refuses the owner as relayer, and is safe to run again.
- **Top-ups:**
  - `planTopUp` gains `relayer`, refilled to 0.01 below 0.005, after the faucet and before the pool.
  - `top-up.ts` reads the relayer from the faucet once it reports 1.1.0.
- **Web:**
  - `POST /api/fee-drip` uses `relayFeeDrip` (`lib/relayer.server.ts`, `RELAYER_MNEMONIC`). It answers 200, 409 with the refusal name, 503 when no relayer is set up, 502 on failure, and never echoes the key.
  - `features/faucet/lib/relay.ts` calls it.
  - The top-up action uses it with nothing to confirm. When the server can't send, a wallet that can pay falls back to `claimFeeDrip`; an empty wallet gets the official-faucet message.
  - `feeTopUp` offers an empty wallet the top-up; `needs-bnb` now means empty and already used.
- **Tests:**
  - Hardhat: relayer access, rules on the user, pause, disable, version, and the relayer top-up plan and run.
  - Vitest: route, relayer, client helper, errors and hook.
