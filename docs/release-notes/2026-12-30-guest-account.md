---
date: 2026-12-30
branch: feat/guest-account
base: dev
scenario-impact: none
---

# Try TintSwap without a wallet

Anyone can now try TintSwap with no wallet installed. The connect dialog offers "Try without a wallet", which makes a test account that lives only in this browser and asks for free test BNB so the first claim and swap can go through.

## Changes

- New wagmi connector `guest()` (`src/lib/guest-connector.ts`), registered next to `injected()`. It keeps a key made with viem's `generatePrivateKey` in `localStorage` under `tintswap:guest` (`src/lib/guest-key.ts`).
  - Its EIP-1193 provider answers `eth_chainId`, `eth_accounts` and `eth_requestAccounts` locally, signs `personal_sign` and `eth_signTypedData_v4` with the local account, fills, signs and sends `eth_sendTransaction` itself, and passes everything else to the BSC testnet RPC.
  - It only works on chain 97. Connecting, switching or sending on any other chain is refused (code 4902).
  - `getClient` returns a viem wallet client with the local account, so wagmi's `signTypedData` and `writeContract`, which the Zama SDK's wagmi signer uses, sign in the browser with no pop-up.
  - `eth_signTypedData_v4` turns JSON integer strings back into `bigint` before signing (`src/lib/typed-data.ts`).
- Connect dialog: a "Try without a wallet" option with a plain note that the account lives only in this browser and is for testing. It shows even when no browser wallet is installed.
- First connect of a new test account asks `/api/fee-drip` for free test BNB. If that can't be sent, the toast points to the official BNB Chain faucet.
- Wallet panel: a "Test account in this browser" label, and "Forget test account" in the power menu for test accounts only. It opens a warning view; confirming disconnects and deletes the key. There is no key export and the key is never shown.
- `requestFeeDrip` moved from the faucet feature to `src/lib/fee-drip.ts`, since the wallet hook now uses it too.

## Removed

- `src/features/faucet/lib/relay.ts` and its test (moved to `src/lib/fee-drip.ts`).

## Verification

- Vitest: connector (key made and reused, reconnect after reload but not after disconnect, new key after forget, Zama-shaped reveal permission signed through wagmi and verified, JSON `eth_signTypedData_v4` and `personal_sign`, transactions filled, signed by the guest and sent on chain 97 against a faked RPC node, other chains refused, no key means no accounts), `useGuestAccount` (fee drip once on first connect, faucet message when refused or broken, forget clears the key, a failed disconnect keeps it), the dialog option and the panel's forget flow.
- The Zama SDK itself was not run live in tests: its wagmi signer calls wagmi's `signTypedData` and `writeContract`, and those exact calls are tested against the connector. Not checked on BSC testnet by me: a real fee drip, claim, swap and reveal with a guest account.
