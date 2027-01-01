import { WILDCARD_CONTRACT as SDK_WILDCARD } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { describe, expect, it } from "vitest";
import { WILDCARD_CONTRACT, ZAMA_ACL_ADDRESS } from "./zama";

describe("WILDCARD_CONTRACT", () => {
  it("matches the Zama SDK's value, so sharing covers every hidden token", () => {
    expect(WILDCARD_CONTRACT).toBe(SDK_WILDCARD);
  });
});

describe("ZAMA_ACL_ADDRESS", () => {
  it("matches the Zama SDK's access list address on BSC testnet", () => {
    expect(ZAMA_ACL_ADDRESS).toBe(bscTestnet.aclContractAddress);
  });
});
