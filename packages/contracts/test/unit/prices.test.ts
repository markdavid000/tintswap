import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decodeAbiParameters,
  encodeFunctionData,
  type Hex,
  keccak256,
  parseEventLogs,
  toHex,
} from "viem";
import { encodePriceUpdate } from "../../exports/signed-prices.js";
import { connect, PRICE } from "../fixtures.js";
import {
  deployPrices,
  now,
  OTHER_SIGNER,
  PRICE_SIGNER,
  setSigned,
  signedUpdate,
  ZERO,
} from "../helpers.js";

const TSLA = 1435;
const BTC = 1;
const ETH = 2;
const UNSET = 99;
const REPLAY = 50;
const UPDATE_LAYOUT = [
  { type: "uint64" },
  {
    type: "tuple[]",
    components: [
      { name: "feedId", type: "uint32" },
      { name: "price", type: "int64" },
      { name: "sourceTime", type: "uint64" },
    ],
  },
  { type: "bytes" },
] as const;
const TOKEN_A = "0x00000000000000000000000000000000000000a1" as const;
const TOKEN_B = "0x00000000000000000000000000000000000000b2" as const;
const TOKEN_C = "0x00000000000000000000000000000000000000c3" as const;
const TOKEN_D = "0x00000000000000000000000000000000000000d4" as const;
const TOKEN_E = "0x00000000000000000000000000000000000000e5" as const;

void describe("TintPrices", async () => {
  const env = await connect();
  const { prices } = await deployPrices(env);
  const { assertions } = env.viem;
  const publicClient = await env.viem.getPublicClient();

  const push = async (
    entries: { feedId: number; price: bigint; sourceTime?: bigint }[],
    at: bigint
  ) => prices.write.updatePrices([[await signedUpdate(env, prices, entries, at)]]);

  void it("returns a fixed price as fresh, with no confidence band", async () => {
    await prices.write.setFixedSource([TOKEN_A, PRICE("1")]);
    const [price, updatedAt] = await prices.read.priceOf([TOKEN_A]);
    assert.equal(price, PRICE("1"));
    assert.equal(updatedAt, await now(env));
    assert.deepEqual(await prices.read.quoteOf([TOKEN_A]), [PRICE("1"), 0n, await now(env)]);
  });

  void it("quotes a signed price with the owner's spread as its confidence, until it is too old", async () => {
    await setSigned(prices, TOKEN_C, TSLA, { spreadBps: 50, maxAge: 60n });
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.priceOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    const t = await now(env);
    await assertions.emitWithArgs(
      push([{ feedId: TSLA, price: PRICE("412.34"), sourceTime: t - 100n }], t),
      prices,
      "PriceStored",
      [TSLA, PRICE("412.34"), -8, t]
    );
    assert.deepEqual(await prices.read.quoteOf([TOKEN_C]), [
      PRICE("412.34"),
      (PRICE("412.34") * 50n) / 10_000n,
      t,
    ]);
    assert.deepEqual(await prices.read.priceOf([TOKEN_C]), [PRICE("412.34"), t]);
    assert.equal(await prices.read.currentPrice([TOKEN_C]), PRICE("412.34"));
    const stored = await prices.read.storedPrice([TSLA]);
    assert.equal(stored.exponent, -8);
    await env.networkHelpers.time.increaseTo(t + 60n);
    assert.equal(await prices.read.currentPrice([TOKEN_C]), PRICE("412.34"));
    await env.networkHelpers.time.increaseTo(t + 61n);
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.quoteOf([TOKEN_C]),
      prices,
      "PriceUnavailable",
      [TOKEN_C]
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.read.quoteOf([TOKEN_E]),
      prices,
      "NoSource",
      [TOKEN_E]
    );
  });

  void it("accepts signed updates through the old Pyth name for free and refuses any payment", async () => {
    await setSigned(prices, TOKEN_D, ETH);
    const update = await signedUpdate(
      env,
      prices,
      [{ feedId: ETH, price: PRICE("1500") }],
      await now(env)
    );
    assert.equal(await prices.read.pythUpdateFee([[update]]), 0n);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.updatePyth([[update]], { value: 1n }),
      prices,
      "WrongUpdateFee",
      [1n, 0n]
    );
    await prices.write.updatePyth([[update]]);
    assert.equal(await prices.read.currentPrice([TOKEN_D]), PRICE("1500"));
  });

  void it("refuses a batch signed by another key, for another chain or for another contract", async () => {
    await setSigned(prices, TOKEN_B, BTC);
    const t = await now(env);
    const entries = [{ feedId: BTC, price: PRICE("50000") }];
    const wrongKey = await signedUpdate(env, prices, entries, t, { account: OTHER_SIGNER });
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.updatePrices([[wrongKey]]),
      prices,
      "BadPriceSigner",
      [OTHER_SIGNER.address]
    );
    for (const options of [{ chainId: 56 }, { verifyingContract: TOKEN_A as Hex }]) {
      const elsewhere = await signedUpdate(env, prices, entries, t, options);
      await assertions.revertWithCustomError(
        prices.write.updatePrices([[elsewhere]]),
        prices,
        "BadPriceSigner"
      );
    }
    const good = await signedUpdate(env, prices, entries, t);
    const [, , signature] = decodeAbiParameters(UPDATE_LAYOUT, `0x${good.slice(10)}`);
    const tampered = encodePriceUpdate(
      t,
      [{ feedId: BTC, price: PRICE("1"), sourceTime: t }],
      signature
    );
    await assertions.revertWithCustomError(
      prices.write.updatePrices([[tampered]]),
      prices,
      "BadPriceSigner"
    );
  });

  void it("refuses updates that are not signed batches", async () => {
    for (const update of ["0x", "0x5449", "0x00000000aa"] as const) {
      await assertions.revertWithCustomError(
        prices.write.updatePrices([[update]]),
        prices,
        "UnreadableUpdate"
      );
    }
  });

  void it("refuses a publish time more than five seconds ahead of the block", async () => {
    await setSigned(prices, TOKEN_B, BTC);
    const next = (await now(env)) + 10n;
    const ahead = await signedUpdate(
      env,
      prices,
      [{ feedId: BTC, price: PRICE("50000") }],
      next + 6n
    );
    await env.networkHelpers.time.setNextBlockTimestamp(next);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.updatePrices([[ahead]]),
      prices,
      "FuturePrice",
      [next + 6n, next]
    );
    const edge = await signedUpdate(
      env,
      prices,
      [{ feedId: BTC, price: PRICE("50000") }],
      next + 6n
    );
    await env.networkHelpers.time.setNextBlockTimestamp(next + 1n);
    await prices.write.updatePrices([[edge]]);
    assert.equal((await prices.read.storedPrice([BTC])).publishTime, next + 6n);
  });

  void it("refuses a Chainlink round older than the feed allows or newer than the batch", async () => {
    await setSigned(prices, TOKEN_E, 7, { maxSourceAge: 1800 });
    const t = await now(env);
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: 7, price: PRICE("1"), sourceTime: t - 1801n }], t),
      prices,
      "StaleSource",
      [7, t - 1801n, t]
    );
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: 7, price: PRICE("1"), sourceTime: t + 1n }], t),
      prices,
      "StaleSource",
      [7, t + 1n, t]
    );
    await push([{ feedId: 7, price: PRICE("1"), sourceTime: t - 1800n }], t);
    assert.equal(await prices.read.currentPrice([TOKEN_E]), PRICE("1"));
  });

  void it("refuses a feed it does not know and a price that is not positive", async () => {
    const t = await now(env);
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: UNSET, price: PRICE("1") }], t),
      prices,
      "InvalidFeedId",
      [UNSET]
    );
    await setSigned(prices, TOKEN_E, 8);
    for (const price of [0n, -1n]) {
      await assertions.revertWithCustomErrorWithArgs(
        push([{ feedId: 8, price }], t),
        prices,
        "InvalidFeedPrice",
        [8, price]
      );
    }
  });

  void it("caps how far one update may move a recent price, and lifts the cap after ten minutes", async () => {
    await setSigned(prices, TOKEN_A, 20, { maxMoveBps: 300, maxSourceAge: 172_800 });
    const t = await now(env);
    await push([{ feedId: 20, price: PRICE("100") }], t);
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: 20, price: PRICE("103.01") }], t + 1n),
      prices,
      "PriceMoveTooLarge",
      [20, PRICE("100"), PRICE("103.01")]
    );
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: 20, price: PRICE("96.99") }], t + 1n),
      prices,
      "PriceMoveTooLarge",
      [20, PRICE("100"), PRICE("96.99")]
    );
    await push([{ feedId: 20, price: PRICE("103") }], t + 1n);
    await push([{ feedId: 20, price: PRICE("99.91") }], t + 2n);
    await env.networkHelpers.time.increaseTo(t + 2n + 601n);
    const later = await now(env);
    await push([{ feedId: 20, price: PRICE("200") }], later);
    assert.equal((await prices.read.storedPrice([20])).price, PRICE("200"));
  });

  void it("ignores a batch no newer than the stored price, so old batches cannot be replayed", async () => {
    await setSigned(prices, TOKEN_B, REPLAY);
    const t = await now(env);
    const first = await signedUpdate(env, prices, [{ feedId: REPLAY, price: PRICE("50000") }], t);
    const second = await signedUpdate(
      env,
      prices,
      [{ feedId: REPLAY, price: PRICE("50100") }],
      t + 1n
    );
    await prices.write.updatePrices([[second]]);
    const replay = await prices.write.updatePrices([[first, second]]);
    const receipt = await publicClient.waitForTransactionReceipt({ hash: replay });
    assert.equal(
      parseEventLogs({ abi: prices.abi, logs: receipt.logs, eventName: "PriceStored" }).length,
      0
    );
    assert.equal((await prices.read.storedPrice([REPLAY])).price, PRICE("50100"));
    assert.equal((await prices.read.storedPrice([REPLAY])).publishTime, t + 1n);
  });

  void it("stores every feed of one batch, prices two tokens from one feed and stores a repeated feed once", async () => {
    await setSigned(prices, TOKEN_A, 30);
    await setSigned(prices, TOKEN_B, 30);
    await setSigned(prices, TOKEN_C, 31);
    const t = await now(env);
    const hash = await push(
      [
        { feedId: 30, price: PRICE("10") },
        { feedId: 31, price: PRICE("20") },
        { feedId: 30, price: PRICE("10.1") },
      ],
      t
    );
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    assert.equal(
      parseEventLogs({ abi: prices.abi, logs: receipt.logs, eventName: "PriceStored" }).length,
      2
    );
    assert.equal(await prices.read.currentPrice([TOKEN_A]), PRICE("10"));
    assert.equal(await prices.read.currentPrice([TOKEN_B]), PRICE("10"));
    assert.equal(await prices.read.currentPrice([TOKEN_C]), PRICE("20"));
  });

  void it("sets a signed source within its bounds, with an event, for the owner only", async () => {
    const valid = [TOKEN_B, TSLA, 60n, 50, 1000, 90_000] as const;
    await assertions.emitWithArgs(prices.write.setSignedSource(valid), prices, "SignedSourceSet", [
      TOKEN_B,
      TSLA,
      60n,
      50,
      1000,
      90_000,
    ]);
    const source = await prices.read.sourceOf([TOKEN_B]);
    assert.equal(source.kind, 3);
    assert.equal(BigInt(source.feedId), BigInt(TSLA));
    assert.deepEqual(await prices.read.signedFeedOf([TSLA]), {
      spreadBps: 50,
      maxMoveBps: 1000,
      maxSourceAge: 90_000,
    });
    await assertions.revertWithCustomError(
      prices.write.setSignedSource([ZERO, TSLA, 60n, 50, 1000, 90_000]),
      prices,
      "ZeroAddress"
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setSignedSource([TOKEN_B, 0, 60n, 50, 1000, 90_000]),
      prices,
      "InvalidFeedId",
      [0]
    );
    for (const maxAge of [0n, 121n]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setSignedSource([TOKEN_B, TSLA, maxAge, 50, 1000, 90_000]),
        prices,
        "InvalidMaxAge",
        [maxAge]
      );
    }
    for (const spread of [0, 101]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setSignedSource([TOKEN_B, TSLA, 60n, spread, 1000, 90_000]),
        prices,
        "InvalidSpread",
        [spread]
      );
    }
    for (const move of [0, 5001]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setSignedSource([TOKEN_B, TSLA, 60n, 50, move, 90_000]),
        prices,
        "InvalidMaxMove",
        [move]
      );
    }
    for (const age of [0, 172_801]) {
      await assertions.revertWithCustomErrorWithArgs(
        prices.write.setSignedSource([TOKEN_B, TSLA, 60n, 50, 1000, age]),
        prices,
        "InvalidSourceAge",
        [age]
      );
    }
    await prices.write.setSignedSource([TOKEN_B, TSLA, 120n, 100, 5000, 172_800]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setSignedSource(valid, { account: env.alice.account }),
      prices,
      "OwnableUnauthorizedAccount",
      [env.alice.account.address]
    );
  });

  void it("rejects bad fixed prices and non-owners", async () => {
    await assertions.revertWithCustomError(
      prices.write.setFixedSource([ZERO, 1n]),
      prices,
      "ZeroAddress"
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setFixedSource([TOKEN_A, 0n]),
      prices,
      "InvalidPrice",
      [TOKEN_A]
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setFixedSource([TOKEN_A, 1n], { account: env.alice.account }),
      prices,
      "OwnableUnauthorizedAccount",
      [env.alice.account.address]
    );
  });

  void it("removes a source", async () => {
    await prices.write.setFixedSource([TOKEN_A, PRICE("2")]);
    await assertions.emitWithArgs(prices.write.removeSource([TOKEN_A]), prices, "SourceRemoved", [
      TOKEN_A,
    ]);
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.removeSource([TOKEN_A]),
      prices,
      "NoSource",
      [TOKEN_A]
    );
  });

  void it("lets only the owner replace the signer, and then refuses the old one", async () => {
    assert.equal(await prices.read.priceSigner(), PRICE_SIGNER.address);
    await assertions.revertWithCustomError(
      prices.write.setPriceSigner([ZERO]),
      prices,
      "ZeroAddress"
    );
    await assertions.revertWithCustomErrorWithArgs(
      prices.write.setPriceSigner([OTHER_SIGNER.address], { account: env.alice.account }),
      prices,
      "OwnableUnauthorizedAccount",
      [env.alice.account.address]
    );
    await assertions.emitWithArgs(
      prices.write.setPriceSigner([OTHER_SIGNER.address]),
      prices,
      "PriceSignerSet",
      [OTHER_SIGNER.address]
    );
    await setSigned(prices, TOKEN_D, 40);
    const t = await now(env);
    await assertions.revertWithCustomErrorWithArgs(
      push([{ feedId: 40, price: PRICE("5") }], t),
      prices,
      "BadPriceSigner",
      [PRICE_SIGNER.address]
    );
    await prices.write.updatePrices([
      [
        await signedUpdate(env, prices, [{ feedId: 40, price: PRICE("5") }], t, {
          account: OTHER_SIGNER,
        }),
      ],
    ]);
    assert.equal(await prices.read.currentPrice([TOKEN_D]), PRICE("5"));
    await prices.write.setPriceSigner([PRICE_SIGNER.address]);
  });

  void it("names its signing domain and knows its version", async () => {
    const [, name, version, chainId, verifyingContract] = await prices.read.eip712Domain();
    assert.equal(name, "TintPrices");
    assert.equal(version, "1");
    assert.equal(chainId, BigInt(await publicClient.getChainId()));
    assert.equal(verifyingContract.toLowerCase(), prices.address.toLowerCase());
    assert.equal(await prices.read.version(), "1.4.0");
    assert.equal(
      await prices.read.ENTRY_TYPEHASH(),
      keccak256(toHex("Entry(uint32 feedId,int64 price,uint64 sourceTime)"))
    );
    assert.equal(
      await prices.read.PRICE_BATCH_TYPEHASH(),
      keccak256(
        toHex(
          "PriceBatch(uint64 publishTime,Entry[] entries)Entry(uint32 feedId,int64 price,uint64 sourceTime)"
        )
      )
    );
  });

  void it("turns on signed prices once, in the upgrade call, for the owner only", async () => {
    const proxy = await env.api.deployProxy("TintPrices", [env.owner.account.address], {
      kind: "uups",
    });
    const old = await env.viem.getContractAt("TintPrices", proxy.address);
    await assertions.revertWithCustomErrorWithArgs(
      old.write.initializeSignedPrices([PRICE_SIGNER.address], { account: env.alice.account }),
      old,
      "OwnableUnauthorizedAccount",
      [env.alice.account.address]
    );
    const next = await env.viem.deployContract("TintPrices");
    const call = encodeFunctionData({
      abi: old.abi,
      functionName: "initializeSignedPrices",
      args: [PRICE_SIGNER.address],
    });
    await assertions.revertWithCustomError(
      old.write.upgradeToAndCall([next.address, call], { account: env.alice.account }),
      old,
      "OwnableUnauthorizedAccount"
    );
    await assertions.revertWithCustomError(
      old.write.upgradeToAndCall([ZERO, "0x"]),
      old,
      "ZeroAddress"
    );
    await old.write.upgradeToAndCall([next.address, call]);
    assert.equal(await old.read.priceSigner(), PRICE_SIGNER.address);
    await assertions.revertWithCustomError(
      old.write.initializeSignedPrices([OTHER_SIGNER.address]),
      old,
      "InvalidInitialization"
    );
    await assertions.revertWithCustomError(
      old.write.initialize([env.owner.account.address]),
      old,
      "InvalidInitialization"
    );
  });
});
