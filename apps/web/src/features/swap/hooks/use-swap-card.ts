"use client";

import { useReducer, useState } from "react";
import { type AppToken, POOL_FEE, PRICE_DECIMALS, findToken } from "@/config/tokens";
import { CURRENCY_SYMBOLS, CURRENCY_TOKEN } from "@/config/currency";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useLocalCurrency } from "@/hooks/use-local-currency";
import { useWallet } from "@/hooks/use-wallet";
import { formatAmount, formatMoney, isAmountInput, parseAmount } from "@/lib/amount";
import { priceOf } from "@/lib/price-book";
import { sharedCopy } from "@/components/shared/copy";
import { minimumOut, quoteIn, quoteOut, unitRate, usdValue } from "../lib/quote";
import { type EditedSide, initialSwapForm, swapFormReducer } from "../lib/swap-form";

export type SwapButton =
  | { kind: "select-token" }
  | { kind: "enter-amount" }
  | { kind: "loading-prices" }
  | { kind: "prices-failed"; retry: () => void }
  | { kind: "no-price"; token: AppToken }
  | { kind: "too-small" }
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

function formatRate(value: bigint, decimals: number) {
  return formatAmount(value, decimals, value >= 10n ** BigInt(decimals) ? 2 : decimals);
}

function priced(token: AppToken | null, prices: ReturnType<typeof useLivePrices>) {
  if (!token || prices.status !== "ready") return null;
  return priceOf(token, prices.prices);
}

export function useSwapCard() {
  const [form, dispatch] = useReducer(swapFormReducer, initialSwapForm("USDT", null));
  const [picking, setPicking] = useState<EditedSide | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const prices = useLivePrices();
  const wallet = useWallet(sharedCopy.wallet);
  const { currency } = useLocalCurrency();
  const currencyKey = CURRENCY_TOKEN[currency];
  const currencyPrice = currencyKey ? priced(findToken(currencyKey), prices) : null;

  const sellToken = findToken(form.sell);
  const buyToken = findToken(form.buy);
  const sellPrice = priced(sellToken, prices);
  const buyPrice = priced(buyToken, prices);
  const editedToken = form.edited === "sell" ? sellToken : buyToken;
  const typed = editedToken ? parseAmount(form.amount, editedToken.decimals) : null;

  let sellAmount: bigint | null = null;
  let buyAmount: bigint | null = null;
  if (typed !== null && sellPrice && buyPrice) {
    if (form.edited === "sell") {
      sellAmount = typed;
      buyAmount = quoteOut(typed, sellPrice, buyPrice, POOL_FEE);
    } else {
      buyAmount = typed;
      sellAmount = quoteIn(typed, sellPrice, buyPrice, POOL_FEE);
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
    .filter((token): token is AppToken => token !== null);

  let button: SwapButton;
  if (!sellToken || !buyToken) button = { kind: "select-token" };
  else if (typed === null || typed === 0n) button = { kind: "enter-amount" };
  else if (prices.status === "loading") button = { kind: "loading-prices" };
  else if (prices.status === "failed") button = { kind: "prices-failed", retry: prices.retry };
  else if (!sellPrice) button = { kind: "no-price", token: sellToken };
  else if (!buyPrice) button = { kind: "no-price", token: buyToken };
  else if (!buyAmount || !sellAmount || minimum === 0n) button = { kind: "too-small" };
  else if (wallet.state.status === "disconnected" || wallet.state.status === "loading")
    button = { kind: "connect" };
  else if (wallet.state.status === "wrong-network") button = { kind: "switch" };
  else button = { kind: "review" };

  function typeAmount(sideName: EditedSide, text: string) {
    if (isAmountInput(text)) dispatch({ type: "type", side: sideName, amount: text });
  }

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "prices-failed") button.retry();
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
    button,
    press,
    typeAmount,
    picking,
    setPicking,
    connectOpen,
    setConnectOpen,
    reviewOpen,
    setReviewOpen,
    wallet,
  };
}
