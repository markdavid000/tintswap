---
date: 2026-12-30
branch: feat/balance-proofs
base: dev
scenario-impact: none
---

# Prove a balance without showing it

You can now prove you hold at least an amount of a hidden token and share a link. Anyone with the link sees only yes or no, never your balance.

## Changes

- Prove a balance page (`/proofs`), in the header's Privacy list: pick a hidden token, type an "at least" amount and create the proof. The holder confirms up to twice: `ACL.allow(balanceHandle, TintProofs)` (skipped when `ACL.isAllowed` already says yes), then `TintProofs.prove(token, threshold)`. The new proof shows at once as "Waiting to be checked" and refreshes every 5 seconds until it has its answer. The button guides the amount, refuses amounts above `uint64`, and sends people without a hidden balance of that token to Shield.
- My proofs: every proof created from this browser, with its answer, a copy link button and an Open link. The list comes from the local activity record (`kind: "proof"`, with the proof number), then reads `proofOf` for each.
- Share page (`/proof/<id>`): public, no wallet needed. Shows the holder's short address, the token, the amount asked, when it was created and the checked answer ("Yes, holds at least X" / "No" / "Waiting to be checked"), read from `proofOf`, with a copy link button.
- Checker route (`/api/proofs`): `POST { proofId }` or the keeper's `POST { proofIds: [...] }`, and `GET` to check every id from `pendingProofs()`. For each waiting proof it reads `proofOf`, gets the public answer and its proof from the Zama relayer with the SDK's `decryption.decryptPublicValues` (Node transport, retried every 2 s for up to 30 s while the gateway catches up), then submits `finalize(proofId, result, decryptionProof)` from the server wallet (`RELAYER_MNEMONIC`, the same wallet as the fee drip). Unknown and already finalized proofs are skipped without spending fees; at most 10 proofs per request; the same proof is never checked twice at once; 20 requests a minute per caller. Answers 400 for bad ids, 429 when asked too often, 503 when the wallet or the proofs address is not set, 502 on failure (details only in the server log).
- Before `bscTestnetDeployment.proofs` is set, both pages say "Coming soon: being set up on the network" and the route answers 503.
- Activity: proofs appear in the activity list, the wallet panel, the statement download ("Balance proof", the amount asked, never the balance) and the What others see record.
- New plain refusals for `BalanceNotShared` and `TooManyPending`.

## Removed

- Nothing.

## Owner steps

- Deploy `TintProofs` (`pnpm --filter @tintswap/contracts deploy-privacy:bsc-testnet`) so `proofs` lands in the deployment record, then merge that record.
- Set `PROOFS_FINALIZE_URL=https://<site>/api/proofs` for the keeper.
- The relayer wallet pays the fee for every `finalize`; keep it topped up with test BNB.

## Verification

- `pnpm preflight` passes.
- Live check of the server path: the SDK's Node transport returned a clear value and a decryption proof for a real publicly decryptable value on BSC testnet.
- Not checked with a wallet: creating a real proof and seeing it finalized, because `TintProofs` is not deployed yet.
