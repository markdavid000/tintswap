import { confidentialTokenAbi } from "@tintswap/contracts";
import { type Address, type Hex, encodeEventTopics, pad } from "viem";
import { describe, expect, it } from "vitest";
import { transferHandle } from "./swap-result";

const POOL: Address = "0x3bdfC31745F58Be4528F7854279Be1cb0AF54C41";
const ME: Address = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const SOMEONE: Address = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const BTC: Address = "0x1111111111111111111111111111111111111111";
const USDT: Address = "0x2222222222222222222222222222222222222222";

function transfer(token: Address, from: Address, to: Address, handle: Hex) {
  return {
    address: token,
    data: "0x" as Hex,
    topics: encodeEventTopics({
      abi: confidentialTokenAbi,
      eventName: "ConfidentialTransfer",
      args: { from, to, amount: handle },
    }) as Hex[],
  };
}

const PAID = pad("0xaa");
const REFUND = pad("0xbb");
const PULLED = pad("0xcc");

describe("transferHandle", () => {
  const logs = [
    transfer(USDT, ME, POOL, PULLED),
    transfer(BTC, POOL, ME, PAID),
    transfer(USDT, POOL, ME, REFUND),
  ];

  it("finds the hidden amount the pool sent back for a token", () => {
    expect(transferHandle(logs, { token: BTC, from: POOL, to: ME })).toBe(PAID);
    expect(transferHandle(logs, { token: USDT, from: POOL, to: ME })).toBe(REFUND);
  });

  it("ignores transfers of other tokens, directions or wallets, matching addresses in any case", () => {
    expect(transferHandle(logs, { token: USDT, from: ME, to: POOL })).toBe(PULLED);
    expect(transferHandle(logs, { token: BTC, from: POOL, to: SOMEONE })).toBeNull();
    expect(transferHandle(logs, { token: BTC, from: POOL.toLowerCase() as Address, to: ME })).toBe(
      PAID
    );
  });

  it("returns nothing when the receipt has no such transfer", () => {
    expect(transferHandle([], { token: BTC, from: POOL, to: ME })).toBeNull();
  });
});
