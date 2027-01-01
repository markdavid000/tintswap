import type { AppToken } from "@/config/tokens";
import type { HiddenBalance } from "@/hooks/use-hidden-balance";
import type { WalletState } from "@/hooks/use-wallet";

export type FormProblem = { kind: "enter-price" } | { kind: "enter-runs" };

export type FormButton =
  | { kind: "select-token" }
  | { kind: "same-token" }
  | { kind: "enter-amount" }
  | FormProblem
  | { kind: "get-tokens"; token: AppToken }
  | { kind: "checking-wallet" }
  | { kind: "connect" }
  | { kind: "switch" }
  | { kind: "reveal"; revealing: boolean }
  | { kind: "checking-balance" }
  | { kind: "balance-failed" }
  | { kind: "not-enough"; token: AppToken }
  | { kind: "full" }
  | { kind: "go" };

export const ACTIVE_BUTTONS: ReadonlySet<FormButton["kind"]> = new Set([
  "connect",
  "switch",
  "reveal",
  "balance-failed",
  "go",
]);

export function chooseFormButton(input: {
  sell: AppToken | null;
  buy: AppToken | null;
  amount: bigint | null;
  problem: FormProblem | null;
  wallet: WalletState["status"];
  balance: HiddenBalance;
  full: boolean;
}): FormButton {
  const { sell, buy, amount, problem, wallet, balance, full } = input;
  if (!sell || !buy) return { kind: "select-token" };
  if (sell.key === buy.key) return { kind: "same-token" };
  if (balance.status === "revealed" && balance.amount === 0n) {
    return { kind: "get-tokens", token: sell };
  }
  if (amount === null || amount === 0n) return { kind: "enter-amount" };
  if (problem) return problem;
  if (wallet === "loading") return { kind: "checking-wallet" };
  if (wallet === "disconnected") return { kind: "connect" };
  if (wallet === "wrong-network") return { kind: "switch" };
  if (balance.status === "sealed") return { kind: "reveal", revealing: balance.revealing };
  if (balance.status === "loading" || balance.status === "none") {
    return { kind: "checking-balance" };
  }
  if (balance.status === "failed") return { kind: "balance-failed" };
  if (amount > balance.amount) return { kind: "not-enough", token: sell };
  if (full) return { kind: "full" };
  return { kind: "go" };
}
