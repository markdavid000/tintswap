import { WILDCARD_CONTRACT as SDK_WILDCARD } from "@zama-fhe/sdk";
import { describe, expect, it } from "vitest";
import { WILDCARD_CONTRACT } from "./zama";

describe("WILDCARD_CONTRACT", () => {
  it("matches the Zama SDK's value, so sharing covers every hidden token", () => {
    expect(WILDCARD_CONTRACT).toBe(SDK_WILDCARD);
  });
});
