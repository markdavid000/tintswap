import {
  AtomicReadyWalletRejectedUpgradeError,
  BaseError,
  ContractFunctionRevertedError,
  HttpRequestError,
  InsufficientFundsError,
  TimeoutError,
  UserRejectedRequestError,
  WaitForCallsStatusTimeoutError,
} from "viem";
import { errorCopy } from "./copy";

export type ActionProblem =
  | { kind: "cancelled"; reason: string }
  | { kind: "unsure"; reason: string }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; reason: string };

export class NoWalletError extends Error {
  constructor() {
    super("No wallet is connected.");
  }
}

export class RefusedError extends Error {
  constructor(readonly errorName: string) {
    super(`Refused: ${errorName}`);
  }
}

export class LandedFailedError extends Error {
  constructor(readonly what: string) {
    super(`${what} did not go through.`);
  }
}

export class FeeDripUnavailableError extends Error {
  constructor() {
    super("The fee top-up could not be sent.");
  }
}

const ZAMA_SIGNING_REJECTED = "SIGNING_REJECTED";

function zamaCode(error: unknown): string | undefined {
  return error instanceof Error && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

const CANCELLED_CODES = new Set<unknown>([4001, "ACTION_REJECTED"]);

function codeOf(error: unknown): unknown {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export function explainProblem(error: unknown): ActionProblem {
  if (error instanceof NoWalletError) return { kind: "failed", reason: errorCopy.noWallet };
  const code = zamaCode(error);
  if (code === ZAMA_SIGNING_REJECTED) return { kind: "cancelled", reason: errorCopy.cancelled };
  const sharingRefusal = code ? errorCopy.sharingRefusals[code] : undefined;
  if (sharingRefusal) return { kind: "refused", reason: sharingRefusal };
  if (error instanceof FeeDripUnavailableError) {
    return { kind: "failed", reason: errorCopy.feeDripUnavailable };
  }
  if (error instanceof RefusedError) {
    const refusal = errorCopy.refusals[error.errorName];
    return refusal
      ? { kind: "refused", reason: refusal }
      : { kind: "failed", reason: errorCopy.generic };
  }
  if (error instanceof BaseError) {
    const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
    const errorName =
      reverted instanceof ContractFunctionRevertedError ? reverted.data?.errorName : undefined;
    const retryable = errorName ? errorCopy.retryable[errorName] : undefined;
    if (retryable) return { kind: "failed", reason: retryable };
    const refusal = errorName ? errorCopy.refusals[errorName] : undefined;
    if (refusal) return { kind: "refused", reason: refusal };
    if (
      error.walk(
        (cause) =>
          cause instanceof UserRejectedRequestError ||
          cause instanceof AtomicReadyWalletRejectedUpgradeError
      )
    ) {
      return { kind: "cancelled", reason: errorCopy.cancelled };
    }
    if (error.walk((cause) => cause instanceof InsufficientFundsError)) {
      return { kind: "failed", reason: errorCopy.needsBnb };
    }
    if (
      error.walk(
        (cause) => cause instanceof TimeoutError || cause instanceof WaitForCallsStatusTimeoutError
      )
    ) {
      return { kind: "unsure", reason: errorCopy.mayStillLand };
    }
    if (error.walk((cause) => cause instanceof HttpRequestError)) {
      return { kind: "failed", reason: errorCopy.networkBusy };
    }
  }
  if (CANCELLED_CODES.has(codeOf(error))) return { kind: "cancelled", reason: errorCopy.cancelled };
  return { kind: "failed", reason: errorCopy.generic };
}
