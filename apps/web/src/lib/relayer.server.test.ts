import { describe, expect, it } from "vitest";
import {
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  encodeErrorResult,
  parseAbi,
} from "viem";
import { isOutOfFees, refusalName } from "./relayer.server";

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

describe("isOutOfFees", () => {
  it("spots the relayer wallet running out of test BNB for its fee", () => {
    expect(isOutOfFees(new BaseError("wrapped", { cause: new InsufficientFundsError() }))).toBe(
      true
    );
    expect(isOutOfFees(new BaseError("other"))).toBe(false);
    expect(isOutOfFees(new Error("plain"))).toBe(false);
  });
});
