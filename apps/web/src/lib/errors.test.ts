import { describe, expect, it } from "vitest";
import {
  AtomicReadyWalletRejectedUpgradeError,
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  UserRejectedRequestError,
  WaitForCallsStatusTimeoutError,
  encodeErrorResult,
  parseAbi,
} from "viem";
import {
  DelegationCooldownError,
  DelegationNotFoundError,
  DelegationSelfNotAllowedError,
  RelayerRequestFailedError,
  SigningRejectedError,
} from "@zama-fhe/sdk";
import { errorCopy } from "./copy";
import { FeeDripUnavailableError, NoWalletError, RefusedError, explainProblem } from "./errors";

describe("explainProblem", () => {
  it("treats a wallet cancel as cancelled, never as a failure", () => {
    const rejected = new BaseError("wrapped", {
      cause: new UserRejectedRequestError(new Error("x")),
    });
    expect(explainProblem(rejected)).toEqual({ kind: "cancelled", reason: errorCopy.cancelled });
    expect(explainProblem({ code: 4001 })).toEqual({
      kind: "cancelled",
      reason: errorCopy.cancelled,
    });
  });

  it("treats turning down the smart account switch as a cancel", () => {
    const declined = new BaseError("wrapped", {
      cause: new AtomicReadyWalletRejectedUpgradeError(new Error("x")),
    });
    expect(explainProblem(declined)).toEqual({ kind: "cancelled", reason: errorCopy.cancelled });
  });

  it("says a batch that took too long may still land", () => {
    expect(explainProblem(new WaitForCallsStatusTimeoutError({ id: "0x1" }))).toEqual({
      kind: "unsure",
      reason: errorCopy.mayStillLand,
    });
  });

  it("treats a cancel inside the hidden token steps as cancelled", () => {
    expect(explainProblem(new SigningRejectedError("User rejected"))).toEqual({
      kind: "cancelled",
      reason: errorCopy.cancelled,
    });
  });

  it("explains a sharing refusal in plain words, without offering a retry", () => {
    expect(explainProblem(new DelegationSelfNotAllowedError("self"))).toEqual({
      kind: "refused",
      reason: errorCopy.sharingRefusals.DELEGATION_SELF_NOT_ALLOWED,
    });
    expect(explainProblem(new DelegationCooldownError("cooldown")).reason).toBe(
      errorCopy.sharingRefusals.DELEGATION_COOLDOWN
    );
    expect(explainProblem(new DelegationNotFoundError("missing")).reason).toBe(
      errorCopy.sharingRefusals.DELEGATION_NOT_FOUND
    );
    expect(explainProblem(new RelayerRequestFailedError("down")).kind).toBe("failed");
  });

  it("names a missing fee and a missing wallet in plain words", () => {
    const poor = new BaseError("wrapped", { cause: new InsufficientFundsError() });
    expect(explainProblem(poor).reason).toBe(errorCopy.needsBnb);
    expect(explainProblem(new NoWalletError()).reason).toBe(errorCopy.noWallet);
  });

  it("explains a refusal from our own contracts in words, without offering a retry", () => {
    const abi = parseAbi(["error ClaimTooSoon(address token, uint64 nextAt)", "error Unknown()"]);
    const refusal = (data: `0x${string}`) =>
      new BaseError("wrapped", {
        cause: new ContractFunctionRevertedError({ abi, functionName: "claim", data }),
      });
    const tooSoon = encodeErrorResult({
      abi,
      errorName: "ClaimTooSoon",
      args: ["0x0000000000000000000000000000000000000001", 1n],
    });
    expect(explainProblem(refusal(tooSoon))).toEqual({
      kind: "refused",
      reason: errorCopy.refusals.ClaimTooSoon,
    });
    expect(explainProblem(refusal(encodeErrorResult({ abi, errorName: "Unknown" })))).toEqual({
      kind: "failed",
      reason: errorCopy.generic,
    });
  });

  it("explains a swap refused for an old price plainly and offers a retry", () => {
    const abi = parseAbi(["error StalePrice(address token, uint64 updatedAt)"]);
    const data = encodeErrorResult({
      abi,
      errorName: "StalePrice",
      args: ["0x0000000000000000000000000000000000000001", 1n],
    });
    const stale = new BaseError("wrapped", {
      cause: new ContractFunctionRevertedError({ abi, functionName: "swap", data }),
    });
    expect(explainProblem(stale)).toEqual({
      kind: "failed",
      reason: errorCopy.retryable.StalePrice,
    });
  });

  it("falls back to a generic sentence", () => {
    expect(explainProblem(new Error("boom"))).toEqual({
      kind: "failed",
      reason: errorCopy.generic,
    });
  });
  it("explains a refusal our server passed on, and an unknown one plainly", () => {
    expect(explainProblem(new RefusedError("FeeDripAlreadyUsed"))).toEqual({
      kind: "refused",
      reason: errorCopy.refusals.FeeDripAlreadyUsed,
    });
    expect(explainProblem(new RefusedError("Unheard"))).toEqual({
      kind: "failed",
      reason: errorCopy.generic,
    });
  });

  it("points to the official faucet when our server can't send test BNB", () => {
    expect(explainProblem(new FeeDripUnavailableError())).toEqual({
      kind: "failed",
      reason: errorCopy.feeDripUnavailable,
    });
  });
});
