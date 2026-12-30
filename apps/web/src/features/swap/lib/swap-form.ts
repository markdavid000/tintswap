export type EditedSide = "sell" | "buy";

export interface SwapForm {
  sell: string | null;
  buy: string | null;
  amount: string;
  edited: EditedSide;
  slippageBps: bigint;
  deadlineMinutes: number;
}

export type SwapFormAction =
  | { type: "pick"; side: EditedSide; token: string; alone?: boolean }
  | { type: "flip" }
  | { type: "type"; side: EditedSide; amount: string }
  | { type: "slippage"; bps: bigint }
  | { type: "deadline"; minutes: number };

export const DEFAULT_SLIPPAGE_BPS = 50n;
const MAX_SLIPPAGE_BPS = 5_000n;
const DEFAULT_DEADLINE_MINUTES = 20;
const MAX_DEADLINE_MINUTES = 4_320;

export function initialSwapForm(sell: string | null, buy: string | null): SwapForm {
  return {
    sell,
    buy,
    amount: "",
    edited: "sell",
    slippageBps: DEFAULT_SLIPPAGE_BPS,
    deadlineMinutes: DEFAULT_DEADLINE_MINUTES,
  };
}

export function swapFormReducer(form: SwapForm, action: SwapFormAction): SwapForm {
  switch (action.type) {
    case "pick": {
      const other = action.side === "sell" ? form.buy : form.sell;
      if (other === action.token) return { ...form, sell: form.buy, buy: form.sell };
      const kept = action.alone ? null : other;
      return action.side === "sell"
        ? { ...form, sell: action.token, buy: kept }
        : { ...form, buy: action.token, sell: kept };
    }
    case "flip":
      return {
        ...form,
        sell: form.buy,
        buy: form.sell,
        edited: form.edited === "sell" ? "buy" : "sell",
      };
    case "type":
      return { ...form, amount: action.amount, edited: action.side };
    case "slippage":
      return action.bps > 0n && action.bps <= MAX_SLIPPAGE_BPS
        ? { ...form, slippageBps: action.bps }
        : form;
    case "deadline":
      return Number.isInteger(action.minutes) &&
        action.minutes > 0 &&
        action.minutes <= MAX_DEADLINE_MINUTES
        ? { ...form, deadlineMinutes: action.minutes }
        : form;
  }
}
