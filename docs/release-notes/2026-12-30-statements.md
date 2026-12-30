---
date: 2026-12-30
branch: feat/statements
base: dev
scenario-impact: none
---

# Download your activity as a statement

The activity page has a "Download statement" button. It saves what the list shows as a spreadsheet file on your device. Nothing is uploaded.

## Changes

- Activity page (`/activity`): "Download statement" next to the entry count. It follows the current filter (All, Swaps, Sends, Shields, Free tokens), so "All" gives the full statement. Off while activity or hidden balances load, and when there is nothing to save.
- The file is a CSV built in the browser with a `Blob` and an object URL, named `tintswap-statement-<0x1234abcd>-<YYYY-MM-DD>.csv`. Columns: Date (ISO, UTC), Action, Tokens, Amount, Note, Sent to, Receipt (BscScan link).
- Amounts appear only where this device knows them: shields, unshields, sends and test BNB. Swaps and hidden free tokens leave Amount blank with the note "Hidden"; visible free tokens point to the receipt.
- When you have revealed your hidden balances, each non-zero one is added after the activity as a "Hidden balance" row dated when the file was made.
- Cells are quoted for commas, quotes and line breaks, and cells starting with `=`, `+`, `-` or `@` are prefixed so spreadsheets do not run them as formulas. The file starts with a UTF-8 byte order mark for Excel.
- Pure builder in `features/activity/lib/statement.ts`; the download runs through `useAction` with a success toast.

## Not included

- Revealed swap results: the app reveals them only on the swap result screen and does not store them, so there is nothing to reuse yet. The ADR's optional revealed amount per swap in the activity store would add them.
- The ADR also places the button on `/privacy` and in the wallet panel with a date range; this change only adds it to `/activity`, using the page filter instead of a range.

## Verification

- `pnpm preflight` passes: 252 web tests, build and smoke test.
- Unit tests for escaping, every activity kind, balances and the file name; hook tests for success, loading, empty and failure; page tests for the button states.
