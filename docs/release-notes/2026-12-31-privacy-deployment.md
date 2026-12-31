---
date: 2026-12-31
branch: chore/deploy-privacy
base: dev
scenario-impact: none
---

# Scheduled buys, limit orders and balance proofs are live on BSC testnet

The owner upgraded the pool and deployed the three privacy contracts. The app's Limit, Scheduled and Prove a balance screens leave their "Coming soon" state once this is merged.

## Changes

- Pool upgraded to 1.1.0 (adds `swapEncrypted`), storage checked by the upgrade script.
- New contracts on BSC testnet, owned by the owner wallet:
  - TintPlans `0xE92dD5e491A340bEE071ad2D806756054ca56bC4`
  - TintLimitOrders `0x31BFAE989B4a61BEe15dbF7f7789Ac8dCFf77d19`
  - TintProofs `0x7C71ce4E762cf2D3D760bBE4995288722f644324`
- `deployments/bscTestnet.json` records them with `privacyStartBlock` 151583281; `.openzeppelin/bsc-testnet.json` records the upgrade.

## Verification

- On chain: pool `version()` returns 1.1.0; all three addresses hold code and return the owner wallet from `owner()`.
