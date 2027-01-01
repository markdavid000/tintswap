---
date: 2027-01-01
branch: feat/picker-tabs
base: dev
scenario-impact: none
---

# Token picker tabs and the missing BNB Chain logos

The token picker now has two tabs at the top, TintSwap and BNB Chain, so BNB Chain tokens no longer sit at the bottom of a long list. BNB Chain DAI and BUSD show their real logos everywhere instead of lettered circles.

## Changes

- Token picker (`src/components/shared/token-picker.tsx`): TintSwap and BNB Chain tabs using the shared `Segmented` control. Opens on TintSwap, or on the tab of the token already chosen. Search works within the open tab; when it only matches in the other tab, a one-line hint offers a button to switch. When a swap is locked to one group, the picker opens on that tab, the other tab is turned off and an info button explains why. The BNB Chain faucet link stays on the BNB Chain tab; the TintSwap faucet link stays on the TintSwap tab. The list fades in on tab change.
- `Segmented` options accept `disabled`.
- Token logos: `BSC_DAI` uses `/tokens/dai.png` and `BSC_BUSD` uses `/tokens/busd.png` (Trust Wallet assets repository, BNB Smart Chain entries for DAI and BUSD, unaltered). `BSC_XRP`, `BSC_BTCB`, `BSC_ETH`, `BSC_USDT` and `BSC_USDC` keep the shared XRP, BTC, ETH, USDT and USDC logos with the BNB Chain badge.

## Removed

- The stacked "TintSwap tokens" / "BNB Chain tokens" sections and the locked-pool text line inside the picker list.

## Verification

- Checked in a browser at phone width: tabs, the cross-tab hint and the BNB Chain logos on `/developers`.
- Picker tests: default tab, switching, opening on the chosen token's tab, search per tab, cross-tab hint, no hint when nothing matches, group lock, faucet links, DAI logo with badge. Config test: every BNB Chain token's logo path.
