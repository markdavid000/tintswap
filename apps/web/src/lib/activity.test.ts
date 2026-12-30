import { encodeAbiParameters, encodeEventTopics, type Hash, type Log, zeroHash } from "viem";
import { describe, expect, it } from "vitest";
import { tintFaucetAbi, tintSwapPoolAbi } from "@tintswap/contracts";
import { appTokens, findToken } from "@/config/tokens";
import { toActivity } from "./activity";

const USER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const usdt = findToken("USDT");
const btc = findToken("BTC");
const eth = findToken("ETH");

function log(
  partial: Pick<Log, "address" | "topics" | "data">,
  hash: Hash,
  time: bigint,
  index = 0
): Log {
  return {
    ...partial,
    blockHash: zeroHash,
    blockNumber: 1n,
    blockTimestamp: time,
    logIndex: index,
    transactionHash: hash,
    transactionIndex: 0,
    removed: false,
  } as Log;
}

const H1 = `0x${"1".repeat(64)}` as Hash;
const H2 = `0x${"2".repeat(64)}` as Hash;
const H3 = `0x${"3".repeat(64)}` as Hash;
const H4 = `0x${"4".repeat(64)}` as Hash;

describe("toActivity", () => {
  it("turns swaps, claims and free test BNB into newest-first entries", () => {
    if (!usdt || !btc || !eth) throw new Error("tokens missing");
    const pool = "0x3bdfC31745F58Be4528F7854279Be1cb0AF54C41" as const;
    const faucet = "0xE1006D652eCa5e993b9e71fd804e4aDfa764146A" as const;
    const swap = log(
      {
        address: pool,
        topics: encodeEventTopics({
          abi: tintSwapPoolAbi,
          eventName: "Swapped",
          args: { user: USER, tokenA: usdt.confidentialAddress, tokenB: btc.confidentialAddress },
        }) as Log["topics"],
        data: "0x",
      },
      H1,
      300n
    );
    const hidden = (token: typeof usdt, index: number) =>
      log(
        {
          address: faucet,
          topics: encodeEventTopics({
            abi: tintFaucetAbi,
            eventName: "ClaimedConfidential",
            args: { user: USER, token: token.address },
          }) as Log["topics"],
          data: encodeAbiParameters([{ type: "uint256" }, { type: "bytes32" }], [1n, zeroHash]),
        },
        H2,
        200n,
        index
      );
    const visible = log(
      {
        address: faucet,
        topics: encodeEventTopics({
          abi: tintFaucetAbi,
          eventName: "Claimed",
          args: { user: USER, token: eth.address },
        }) as Log["topics"],
        data: encodeAbiParameters([{ type: "uint256" }], [10n ** 18n]),
      },
      H3,
      100n
    );
    const bnb = log(
      {
        address: faucet,
        topics: encodeEventTopics({
          abi: tintFaucetAbi,
          eventName: "FeeDripped",
          args: { user: USER },
        }) as Log["topics"],
        data: encodeAbiParameters([{ type: "uint256" }], [5n * 10n ** 15n]),
      },
      H4,
      400n
    );

    expect(toActivity([visible, hidden(usdt, 0), hidden(btc, 1), swap, bnb], appTokens)).toEqual([
      { kind: "bnb", hash: H4, time: 400, amount: 5n * 10n ** 15n },
      { kind: "swap", hash: H1, time: 300, tokens: [usdt, btc] },
      { kind: "claim", hash: H2, time: 200, hidden: true, tokens: [usdt, btc] },
      { kind: "claim", hash: H3, time: 100, hidden: false, tokens: [eth] },
    ]);
  });

  it("leaves out records it doesn't know", () => {
    if (!usdt) throw new Error("tokens missing");
    const stranger = log(
      {
        address: "0x3bdfC31745F58Be4528F7854279Be1cb0AF54C41",
        topics: encodeEventTopics({
          abi: tintSwapPoolAbi,
          eventName: "Swapped",
          args: {
            user: USER,
            tokenA: usdt.confidentialAddress,
            tokenB: "0x00000000000000000000000000000000000000b2",
          },
        }) as Log["topics"],
        data: "0x",
      },
      H1,
      1n
    );
    expect(toActivity([stranger], appTokens)).toEqual([]);
  });
});
