import { describe, expect, it } from "vitest";
import { BaseError, InsufficientFundsError, UserRejectedRequestError } from "viem";
import { errorCopy } from "./copy";
import { NoWalletError, explainProblem } from "./errors";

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

  it("names a missing fee and a missing wallet in plain words", () => {
    const poor = new BaseError("wrapped", { cause: new InsufficientFundsError() });
    expect(explainProblem(poor).reason).toBe(errorCopy.needsBnb);
    expect(explainProblem(new NoWalletError()).reason).toBe(errorCopy.noWallet);
  });

  it("falls back to a generic sentence", () => {
    expect(explainProblem(new Error("boom"))).toEqual({
      kind: "failed",
      reason: errorCopy.generic,
    });
  });
});
