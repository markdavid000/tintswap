# Plan: read live prices from Pyth Pro

Decision: [ADR-2026-12-30-pyth-pro-prices.md](../adr/ADR-2026-12-30-pyth-pro-prices.md), accepted.

## Files

- `packages/contracts/contracts/TintPrices.sol`: verify with Pyth Pro, read the payload, store per feed, re-entry guard; version 1.1.1.
- `contracts/interfaces/IPythPro.sol` (new), `ITintPrices.sol` (events and errors).
- `contracts/mocks/PythProMock.sol` replaces `PythMock.sol`.
- `config/tokens.ts` (`proId`), `config/networks.ts` (Pro address), `scripts/deploy.ts`, `scripts/upgrade-prices.ts` (new), `package.json`, `scripts/slither.sh`.
- `test/helpers.ts`, `test/unit/prices.test.ts`, `pool.test.ts`, `hand-over.test.ts`.
- `apps/web/src/lib/pyth.server.ts`, `config/server-env.ts`, `app/api/prices/route.ts` and their tests.

## Payload

Checked against a real BNB testnet update: magic `0x93c7d375`, timestamp (8 bytes, microseconds), channel (1), feed count (1), then per feed: id (4), property count (1), and properties `0` price (int64), `4` exponent (int16), `5` confidence (uint64).

## Rollout

1. Merge to dev.
2. The owner runs `pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet`: upgrade (with the Pyth Pro address as constructor argument) and 12 `setPythSource` calls. It is resumable.
3. A USDT to BTC swap on the swap branch's app, checked on BscScan.

## Removed

Core code path, `PythMock`, `@pythnetwork/pyth-sdk-solidity`, Hermes' signed updates.
