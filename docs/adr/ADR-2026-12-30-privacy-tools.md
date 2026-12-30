# ADR-2026-12-30: Privacy tools: guest account, What others see, accountant access, statements, scheduled buys, balance proofs and limit orders

- **Status:** Accepted
- **Approved by:** markdavid000, 2026-12-30 (asked to bring Option C's three features back in when approving)
- **Companion:** [ADR-2026-12-30-privacy-tools-for-dummies.md](ADR-2026-12-30-privacy-tools-for-dummies.md)

## Context

- TintSwap swaps hidden tokens end to end (PR #12). Shield, Unshield and Send are already approved in [the web app plan](../plans/2026-12-28-web-app-plan.md) and [the official test tokens record](ADR-2026-12-29-official-test-tokens.md), and are built next.
- The hackathon gallery review (2026-12-30) looked at 635 projects, 201 of them in the Zama track. The most polished rivals have tools we lack:
  - Bourse, Callbook and Tint let people try without installing a wallet.
  - Bourse and CipherFi show your real amounts beside what the public sees.
  - Both let you give one accountant read-only access.
  - Both let you download a statement.
  - Bourse has scheduled buys, CipherFi proves facts about balances without showing them, and Bourse and Antiphase keep limit prices hidden.
- Zama's judging asks for "what stays encrypted and who can decrypt it" and for encrypted state that is "straightforward to use". These four tools answer both questions on screen.
- What already exists to build on:
  - Zama SDK 3.10.0. `Delegations` calls the ACL's `delegateForUserDecryption`. One delegation can cover every hidden token at once (`WILDCARD_CONTRACT`), with an end date at least one hour ahead, and can be revoked. Delegated reads go through the SDK's delegated decrypt.
  - Gasless test BNB: the relayer's fee drip, with a daily cap and a per-recipient maximum balance.
  - The recent-activity history (local record plus the public node, cached in the browser).
  - viem's `generatePrivateKey` and `privateKeyToAccount`, and wagmi's `createConnector`. No new packages are needed.
- `TintSwapPool.swap` only takes amounts encrypted by the caller with an input proof. A contract can't make such proofs on chain, so it can't swap for a user today.
- Zama's ACL lets any account that may read a value grant another account access (`ACL.allow`), and public decryption results come with KMS signatures that `FHE.checkSignatures` verifies on chain.
- Constraints: free plans only, no server-side accounts, test BNB is scarce.

## Options considered

### Option A: only the approved Shield, Unshield and Send

The least work. We stay behind the top rivals on first-run experience and on showing the privacy.

### Option B: these four tools, client-side only, after Shield and Send

All four run in the browser on top of existing contracts, Zama's ACL and the relayer. About 2.5 days of work after Shield and Send. There is no server state, and no contract or storage change.

### Option C: Option B plus scheduled buys, balance proofs and limit orders

Adds three contracts, one new pool entry point and a scheduled keeper. More work and more hidden-amount flows to test, but every top rival feature is then covered.

## Decision

Option C, built in this order after Shield, Unshield and Send: the four browser tools (1 to 4), then the pool entry point and the three contracts (5 to 8).

### 1. Guest account ("Try without a wallet")

- The connect menu gains **"Try without a wallet"**.
  - It creates a private key in the browser with `generatePrivateKey`.
  - The key is stored in `localStorage` under `tintswap:guest`.
  - The app connects through a new wagmi connector, `guestConnector`.
- `guestConnector` wraps a small EIP-1193 provider:
  - `eth_accounts`, `eth_requestAccounts` and `eth_chainId` are answered locally.
  - `personal_sign` and `eth_signTypedData_v4` are signed with the local account. That covers Zama's reveal permission, so a guest never sees a confirmation pop-up.
  - `eth_sendTransaction` is filled (nonce, gas, fees), signed locally and sent with `eth_sendRawTransaction`.
  - Everything else goes to the app's BSC testnet RPC.
  - It only answers for chain 97. Any other chain is refused, so a guest key can never touch mainnet.
- On first connect the app asks the relayer's existing `/api/fee-drip` for free test BNB. The faucet claims and swaps then work as for any wallet.
  - When the daily cap is reached, the guest sees the existing official-faucet message.
- The wallet panel labels the account **"Test account in this browser"**. It offers **"Forget test account"**, which deletes the key after a warning that its tokens will be lost.
  - There is no key export. This is a testnet convenience, not a wallet.

### 2. What others see (`/privacy`)

- Two columns per hidden token you hold:
  - **You see:** your revealed balance (or "Reveal" when you haven't revealed it).
  - **Everyone else sees:** the encrypted code that `confidentialBalanceOf` returns, shortened (`0x30be…0500`).
- Under the columns, **"Your public record"**: your recent activity as the public sees it. It shows which tokens, when, and a receipt link, with "hidden" where an amount is encrypted. Shields and unshields show their amount, because that step is public; the page says so.
- A fixed **"Who can see what"** table:
  - balance, swap amount, swap direction, send amount: only you;
  - which tokens, your address, the time, shield and unshield amounts: everyone;
  - your accountant: only if you add one.
- The shortened code is the one place outside `developers` and `how-it-works` where a raw value appears on screen. It is the point of the page, so it is allowed here only. `copy:check` keeps scanning `copy.ts`, and the code is data, not copy.

### 3. Accountant access (`/sharing`)

- **Your accountant** tab: enter an address and choose how long the access lasts (1 day, 30 days or 1 year).
  - One transaction: `delegateDecryption({ contractAddress: WILDCARD_CONTRACT, delegateAddress, expirationDate })`.
  - The page lists active access with its end date and a **"Remove access"** button (`revokeDelegation`).
  - It states plainly that they can read your balances and swap results but cannot move, send or swap anything.
- **Your clients** tab: enter a client's address to read their hidden balances through delegated decryption. This needs the accountant's own reveal permission, and works only while access is active.
- Zama's errors (end date too soon, self, cooldown, not found) are mapped to plain sentences in `copy.ts`.

### 4. Statement download

- A **"Download statement"** button on `/privacy` and in the wallet panel. Choose a range (this month, last month, everything) and what to include.
- Built entirely in the browser from:
  - recent activity (local record plus network history);
  - revealed balances;
  - swap results you revealed on this device (the activity store gains an optional revealed amount per swap).
- Rows hold date, action, tokens, amount (only where known to you), and receipt link. The file is a CSV made with a `Blob` and nothing is uploaded.

### Activity covers every action

- `lib/activity.ts` gains `shield`, `unshield` and `send` entries as those screens ship. They are read from the wrappers' `Wrap`, `UnwrapRequested`, `UnwrapFinalized` and `ConfidentialTransfer` events, and recorded locally when the action lands.
- History reads add every hidden token address (14 TintSwap and 7 BNB Chain) to the same cached 10,000-block pieces.
- Accountant access added or removed is recorded locally as well.

### 5. Pool entry point for contracts

- `TintSwapPool` 1.1.0 adds `swapEncrypted(SwapRequestEncrypted calldata request, bytes[] calldata priceUpdates)`.
  - The request carries `euint64` handles instead of external inputs.
  - Each handle must pass `FHE.isSenderAllowed`, so a caller can only spend amounts it may read.
  - From there it runs exactly the same legs, settle, pull and send as `swap`.
- Storage is unchanged. It is a UUPS upgrade the owner runs with `pnpm upgrade-pool:bsc-testnet`, checked by `validate-upgrades`.

### 6. Scheduled buys (`TintPlans`)

- **Create:** the user sends a hidden budget of token A into the contract with `confidentialTransferAndCall`, so the contract books the amount that actually arrived.
  - The same call carries the plan: token B, a hidden amount per run, an interval (daily or weekly) and an end date.
- **Run:** `run(planId, priceUpdates)` is open to anyone once a run is due.
  - It spends `min(amount per run, budget left)` with `FHE.min`, with no branching.
  - It swaps through `swapEncrypted` and sends what came out straight to the user.
- **Stop:** `cancel(planId)` returns the budget left.
- **Privacy:** the amounts, budget and results stay hidden. Which tokens, the direction and the run times are public, and the page says so.
- Limits: 3 active plans per address and 50 in total. The interval is at least 1 hour.

### 7. Balance proofs (`TintProofs`)

- **Grant:** the holder grants the contract access to their current balance code with `ACL.allow`. This is one confirmation.
- **Request:** `prove(token, threshold)` computes `FHE.ge(balance, threshold)` and marks the yes or no publicly decryptable. Only the holder can start a proof about themselves.
- **Finalize:** the relayer route `/api/proofs` decrypts it publicly and calls `finalize(proofId, cleartext, signatures)`, which checks the KMS signatures with `FHE.checkSignatures` and stores `{holder, token, threshold, result, time}`.
- **Share:** a page `/proof/<id>` shows "This address held at least 1,000 USDT on 30 Dec, checked on chain", with the receipt link.
- **Privacy:** only one yes or no per proof is ever revealed, and only by the holder's choice. The balance itself never is.

### 8. Limit orders (`TintLimitOrders`)

- **Place:** the user sends a hidden amount of token A in with `confidentialTransferAndCall`. The same call carries token B, a hidden limit price and an end date of at most 7 days.
- **Fill:** `tryFill(orderId, priceUpdates)` is open to anyone.
  - It updates prices and reads the public price, then computes `hit = FHE.ge(price, limit)` (or `le` for buys) and `FHE.and(hit, FHE.not(filled))`.
  - It swaps `FHE.select(go, amount, 0)` through `swapEncrypted`, sends the result to the user and records `filled` as an encrypted flag.
  - An observer sees attempts, never whether one filled.
- **Cancel:** `cancel(orderId)` returns whatever is left. The user can reveal the order's state at any time.
- Limits: 3 open orders per address and 30 in total.

### Keeper

- A GitHub Actions workflow `keeper.yml` runs every 30 minutes on the free tier.
  - It runs `pnpm --filter @tintswap/contracts keeper:bsc-testnet`, which runs due plans and tries open orders with a fresh Pyth Pro update.
  - It also asks `/api/proofs` to finalize any waiting proofs.
- It signs with a new keeper wallet (GitHub secret `KEEPER_MNEMONIC`) and reads `PYTH_API_KEY` as a secret. The existing hourly top-up keeps that wallet funded.
- The user-facing pages also offer "Run now" or "Check now" buttons that call the same functions, so nothing waits on the keeper when someone is watching.

## Diagram

```
                ┌──────────── browser ────────────┐
 Try without    │ guest key (localStorage, chain  │──sign──► BSC testnet RPC
 a wallet ────► │ 97 only) ─► guestConnector ─────┼────────► pool / faucet / wrappers
                │                                 │
                │ Zama SDK ─ reveal (own permit) ─┼──► Zama relayer / KMS
                │          └ delegated reveal ────┼──► (accountant reading a client)
                │                                 │
                │ /privacy: revealed vs on-chain  │◄── confidentialBalanceOf (codes)
                │ /sharing: delegate / revoke ────┼──► ACL.delegateForUserDecryption
                │ statement.csv (Blob, local)     │◄── activity store + history cache
                └──────────────┬──────────────────┘
                               │ first connect
                               ▼
                    /api/fee-drip (relayer, daily cap) ──► free test BNB to the guest

 keeper.yml (every 30 min) ──► TintPlans.run ─────────┐
                           └─► TintLimitOrders.tryFill ┼─► TintSwapPool.swapEncrypted ─► user
 holder ─ ACL.allow ─► TintProofs.prove ─► public decrypt ─► /api/proofs ─► finalize ─► /proof/<id>
```

## Consequences

- Better:
  - Anyone can try a real hidden swap in under a minute with no wallet and no pop-ups.
  - The privacy model is visible on screen, which matches Zama's judging criteria directly.
  - Accountant access and statements show a path to real-world use and mainnet readiness.
- Costs and risks:
  - A guest key lives in `localStorage`. Anything able to run script on our origin could read it.
    - Mitigations: testnet only, enforced in the connector; clear labelling; no key export; our existing strict headers.
    - Accepted for test tokens with no value.
  - Guests draw on the fee drip. The existing daily cap and per-recipient maximum bound the cost. When it runs out, guests get the official-faucet message like everyone else.
  - Delegation is one on-chain transaction for the sharer, plus one reveal permission for the accountant.
  - Zama enforces a cooldown between changes for the same pair. The page shows when the next change is possible instead of failing.
  - About 2.5 days of work after Shield, Unshield and Send.
- New routes `/privacy` and `/sharing`. New wallet-panel items for the guest label, Forget, the statement and Sharing.
- Contracts:
  - New: `TintPlans`, `TintProofs` and `TintLimitOrders`, each UUPS like the rest and owned by the owner wallet.
  - `TintSwapPool` 1.1.0 gains `swapEncrypted`, with storage unchanged.
  - The owner runs the deploy and upgrade.
- Ops:
  - New workflow `keeper.yml`, a new keeper wallet, and GitHub secrets `KEEPER_MNEMONIC` and `PYTH_API_KEY`.
  - Each keeper run costs test BNB. The caps above bound it, and the first fork rehearsal measures the real cost per run before the schedule is switched on.
- Plans and orders reveal their tokens, direction and timing. Only amounts, budgets, limit prices and outcomes stay hidden.
- No packages added or removed.

## Verification

- Hardhat, for each contract:
  - every revert path and event;
  - a wrong account can't read amounts, budgets, limits, results or a balance proof's input;
  - `swapEncrypted` refuses handles the caller may not read.
- Hardhat: a plan runs only when due, never spends past its budget and returns the rest on cancel.
- Hardhat: an order fills once when the price crosses its limit and never again, and refunds on cancel.
- Hardhat: a proof finalizes only with valid KMS signatures, and only the holder can start one.
- Fork rehearsal of the pool upgrade against BSC testnet, plus the keeper's gas per run.

- Vitest:
  - `guestConnector` signs typed data and transactions locally, refuses any chain but 97, and connects, disconnects and forgets.
  - The fee drip is requested once on a guest's first connect.
  - `/privacy` shows revealed and hidden states, the codes, the public record and the who-can-see table.
  - `/sharing` grants access with each duration and revokes it, maps every SDK error to copy, and reads a client only while access is active.
  - The statement CSV has exact rows for a fixed activity set and range, with no amount where none is known.
  - Activity parses shield, unshield and send events.
- On BSC testnet:
  - **Guest:** in a fresh browser profile, try without a wallet, get free test BNB, claim hidden USDT, swap to BTC and reveal, with no wallet installed.
  - **Accountant:** with the owner's wallet, give a second wallet 1 day of access. Read the owner's balances from the second wallet, remove access, and confirm the read is refused.
  - **Statement:** download a statement and check it against the activity list.
