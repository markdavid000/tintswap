import { describe, expect, it } from "vitest";
import { BaseError, ContractFunctionRevertedError, encodeErrorResult, parseAbi } from "viem";
import { refusalName } from "./relayer.server";

const abi = parseAbi(["error FeeDripAlreadyUsed()"]);

describe("refusalName", () => {
  it("finds the faucet's reason inside a failed request", () => {
    const reverted = new ContractFunctionRevertedError({
      abi,
      functionName: "claimFeeDripFor",
      data: encodeErrorResult({ abi, errorName: "FeeDripAlreadyUsed" }),
    });
    expect(refusalName(new BaseError("wrapped", { cause: reverted }))).toBe("FeeDripAlreadyUsed");
  });

  it("returns nothing for other failures", () => {
    expect(refusalName(new Error("network"))).toBeNull();
    expect(refusalName(new BaseError("other"))).toBeNull();
  });
});
