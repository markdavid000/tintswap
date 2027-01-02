"use client";

import { useReducer, useState } from "react";
import {
  type AppToken,
  POOL_FEE,
  PRICE_DECIMALS,
  SWAP_POOLS,
  SWAP_POOL_ORDER,
  type SwapPool,
  findToken,
} from "@/config/tokens";
import { CURRENCY_SYMBOLS, CURRENCY_TOKEN } from "@/config/currency";
import { type HiddenBalance, useHiddenBalance } from "@/hooks/use-hidden-balance";
import { type PublicBalance, usePublicBalance } from "@/hooks/use-public-balance";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useWallet } from "@/hooks/use-wallet";
import type { ConfirmMode } from "@/hooks/use-wallet-batch";
import { formatAmount, formatMoney, isAmountInput, parseAmount } from "@/lib/amount";
import { confidenceOf, isMarketClosed, priceOf, usdValue } from "@/lib/price-book";
import { sharedCopy } from "@/components/shared/copy";
import { minimumOut, quoteIn, quoteOut, unitRate } from "../lib/quote";
import { type EditedSide, initialSwapForm, swapFormReducer } from "../lib/swap-form";
import { type SwapFrom, type SwapOutcome, useSwap } from "./use-swap";
import { useSwapResult } from "./use-swap-result";

export type SwapButton =
  | { kind: "select-token" }
  | { kind: "enter-amount" }
  | { kind: "loading-prices" }
  | { kind: "prices-failed"; retry: () => void }
  | { kind: "no-price"; token: AppToken; closed: boolean }
  | { kind: "too-small" }
  | { kind: "over-limit"; token: AppToken; limit: bigint }
  | { kind: "not-enough"; token: AppToken }
  | { kind: "get-tokens"; token: AppToken }
  | { kind: "reveal"; reveal: () => void; revealing: boolean }
  | { kind: "checking-balance" }
  | { kind: "balance-failed"; retry: () => void }
  | { kind: "checking-wallet" }
  | { kind: "connect" }
  | { kind: "switch" }
  | { kind: "review" };

export interface SwapRate {
  base: string;
  quote: string;
  amount: string;
}

export interface SwapSide {
  token: AppToken | null;
  text: string;
  amount: bigint | null;
  value: string | null;
}

const QUICK_PICKS = ["BNB", "BTC", "ETH", "USDC", "USDT", "XAU"];

const OPEN_POOLS: readonly SwapPool[] = SWAP_POOL_ORDER.filter((pool) => SWAP_POOLS[pool] !== null);

function asBalance(visible: PublicBalance): HiddenBalance {
  return visible.status === "ready" ? { status: "revealed", amount: visible.amount } : visible;
}

function overLimit(token: AppToken, amount: bigint): SwapButton | null {
  return token.maxSwap !== null && amount > token.maxSwap
    ? { kind: "over-limit", token, limit: token.maxSwap }
    : null;
}

function formatRate(value: bigint, decimals: number) {
  return formatAmount(value, decimals, value >= 10n ** BigInt(decimals) ? 2 : decimals);
}

function priced(token: AppToken | null, prices: ReturnType<typeof useLivePrices>) {
  if (!token || prices.status !== "ready") return null;
  return priceOf(token, prices.prices);
}

function cautious(
  token: AppToken | null,
  prices: ReturnType<typeof useLivePrices>,
  side: "bid" | "ask"
) {
  if (!token || prices.status !== "ready") return null;
  const price = priceOf(token, prices.prices);
  const confidence = confidenceOf(token, prices.confidence);
  if (price === null || confidence === null) return null;
  return side === "bid" ? price - confidence : price + confidence;
}

export function useSwapCard() {
  const [form, dispatch] = useReducer(swapFormReducer, initialSwapForm("USDT", null));
  const [picking, setPicking] = useState<EditedSide | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [outcome, setOutcome] = useState<SwapOutcome | null>(null);
  const prices = useLivePrices();
  const wallet = useWallet(sharedCopy.wallet);
  const { currency } = useLocalCurrency();
  const currencyKey = CURRENCY_TOKEN[currency];
  const currencyPrice = currencyKey ? priced(findToken(currencyKey), prices) : null;

  const sellToken = findToken(form.sell);
  const buyToken = findToken(form.buy);
  const [chosenFrom, setFrom] = useState<SwapFrom>("hidden");
  const canPayVisible = sellToken?.pool === "bnb-chain";
  const from: SwapFrom = canPayVisible ? chosenFrom : "hidden";
  const hiddenBalance = useHiddenBalance(sellToken);
  const visibleBalance = usePublicBalance(from === "visible" ? sellToken : null);
  const balance = from === "visible" ? asBalance(visibleBalance) : hiddenBalance;
  const swap = useSwap((result) => {
    setOutcome(result);
    dispatch({ type: "type", side: "sell", amount: "" });
  });
  const result = useSwapResult(outcome);
  const reviewLocked =
    swap.working || result.status === "loading" || (result.status === "sealed" && result.revealing);
  const sellPrice = priced(sellToken, prices);
  const buyPrice = priced(buyToken, prices);
  const sellBid = cautious(sellToken, prices, "bid");
  const buyAsk = cautious(buyToken, prices, "ask");
  const editedToken = form.edited === "sell" ? sellToken : buyToken;
  const typed = editedToken ? parseAmount(form.amount, editedToken.decimals) : null;

  let sellAmount: bigint | null = null;
  let buyAmount: bigint | null = null;
  if (typed !== null && sellBid && buyAsk) {
    if (form.edited === "sell") {
      sellAmount = typed;
      buyAmount = quoteOut(typed, sellBid, buyAsk, POOL_FEE);
    } else {
      buyAmount = typed;
      sellAmount = quoteIn(typed, sellBid, buyAsk, POOL_FEE);
    }
  } else if (typed !== null) {
    if (form.edited === "sell") sellAmount = typed;
    else buyAmount = typed;
  }

  function side(
    token: AppToken | null,
    amount: bigint | null,
    price: bigint | null,
    edited: boolean
  ): SwapSide {
    const text = edited
      ? form.amount
      : amount !== null && token
        ? formatAmount(amount, token.decimals)
        : "";
    const usd = amount !== null && token && price ? usdValue(amount, token.decimals, price) : null;
    const local =
      usd === null
        ? null
        : currencyKey === null
          ? usd
          : currencyPrice
            ? (usd * 10n ** BigInt(PRICE_DECIMALS)) / currencyPrice
            : null;
    const money =
      local === null ? null : formatMoney(local, PRICE_DECIMALS, CURRENCY_SYMBOLS[currency]);
    return { token, text, amount, value: money };
  }

  const sell = side(sellToken, sellAmount, sellPrice, form.edited === "sell");
  const buy = side(buyToken, buyAmount, buyPrice, form.edited === "buy");
  const minimum = buyAmount !== null ? minimumOut(buyAmount, form.slippageBps) : null;
  let rate: SwapRate | null = null;
  if (sellToken && buyToken && sellPrice && buyPrice) {
    const [base, quote, basePrice, quotePrice] =
      sellPrice >= buyPrice
        ? [sellToken, buyToken, sellPrice, buyPrice]
        : [buyToken, sellToken, buyPrice, sellPrice];
    rate = {
      base: base.symbol,
      quote: quote.symbol,
      amount: formatRate(unitRate(basePrice, quotePrice, quote.decimals), quote.decimals),
    };
  }

  const quickPicks = QUICK_PICKS.filter((key) => key !== form.sell && key !== form.buy)
    .map(findToken)
    .filter((token): token is AppToken => token !== null)
    .filter((token) => !sellToken || token.pool === sellToken.pool);

  function lockFor(sideName: EditedSide): SwapPool | null {
    const other = sideName === "sell" ? buyToken : sellToken;
    return other ? other.pool : null;
  }

  function pick(sideName: EditedSide, key: string) {
    const token = findToken(key);
    const other = sideName === "sell" ? buyToken : sellToken;
    const alone = token !== null && other !== null && other.pool !== token.pool;
    dispatch({ type: "pick", side: sideName, token: key, alone });
  }

  const limit =
    sellToken && buyToken && sellAmount !== null && buyAmount !== null
      ? (overLimit(sellToken, sellAmount) ?? overLimit(buyToken, buyAmount))
      : null;
  let button: SwapButton;
  if (sellToken && balance.status === "revealed" && balance.amount === 0n)
    button = { kind: "get-tokens", token: sellToken };
  else if (!sellToken || !buyToken) button = { kind: "select-token" };
  else if (typed === null || typed === 0n) button = { kind: "enter-amount" };
  else if (prices.status === "loading") button = { kind: "loading-prices" };
  else if (prices.status === "failed") button = { kind: "prices-failed", retry: prices.retry };
  else if (!sellBid)
    button = {
      kind: "no-price",
      token: sellToken,
      closed: isMarketClosed(sellToken, prices.closed),
    };
  else if (!buyAsk)
    button = { kind: "no-price", token: buyToken, closed: isMarketClosed(buyToken, prices.closed) };
  else if (!buyAmount || !sellAmount || minimum === 0n) button = { kind: "too-small" };
  else if (limit) button = limit;
  else if (balance.status === "sealed")
    button = { kind: "reveal", reveal: balance.reveal, revealing: balance.revealing };
  else if (balance.status === "loading") button = { kind: "checking-balance" };
  else if (balance.status === "failed") button = { kind: "balance-failed", retry: balance.retry };
  else if (balance.status === "revealed" && sellAmount > balance.amount)
    button = { kind: "not-enough", token: sellToken };
  else if (wallet.state.status === "loading") button = { kind: "checking-wallet" };
  else if (wallet.state.status === "disconnected") button = { kind: "connect" };
  else if (wallet.state.status === "wrong-network") button = { kind: "switch" };
  else button = { kind: "review" };

  function typeAmount(sideName: EditedSide, text: string) {
    if (isAmountInput(text)) dispatch({ type: "type", side: sideName, amount: text });
  }

  function fillShare(percent: number) {
    if (balance.status !== "revealed" || !sellToken || balance.amount === 0n) return;
    const share = (balance.amount * BigInt(percent)) / 100n;
    dispatch({
      type: "type",
      side: "sell",
      amount: formatAmount(share, sellToken.decimals, sellToken.decimals).replaceAll(",", ""),
    });
  }

  function confirm(mode: ConfirmMode = "auto") {
    if (button.kind !== "review" || !sellToken || !buyToken || !sellAmount || minimum === null) {
      return;
    }
    swap.start(
      {
        sell: sellToken,
        buy: buyToken,
        amount: sellAmount,
        minimum,
        deadlineMinutes: form.deadlineMinutes,
        from,
      },
      mode
    );
  }

  function openReview(open: boolean) {
    if (!open && reviewLocked) return;
    setReviewOpen(open);
    if (!open) setOutcome(null);
  }

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "prices-failed") button.retry();
    else if (button.kind === "reveal") button.reveal();
    else if (button.kind === "balance-failed") button.retry();
    else if (button.kind === "review") setReviewOpen(true);
  }

  return {
    form,
    dispatch,
    sell,
    buy,
    minimum,
    rate,
    quickPicks,
    pools: OPEN_POOLS,
    from,
    canPayVisible,
    setFrom,
    lockFor,
    pick,
    button,
    press,
    typeAmount,
    picking,
    setPicking,
    connectOpen,
    setConnectOpen,
    reviewOpen,
    setReviewOpen: openReview,
    wallet,
    balance,
    fillShare,
    swap,
    confirm,
    outcome,
    result,
    reviewLocked,
  };
}
