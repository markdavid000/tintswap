"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { useHiddenBalance } from "@/hooks/use-hidden-balance";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useWallet } from "@/hooks/use-wallet";
import { formatAmount, isAmountInput, parseAmount } from "@/lib/amount";
import { priceOf } from "@/lib/price-book";
import { chooseFormButton } from "../lib/form-button";
import { type ExpiryChoice, orderExpiry } from "../lib/schedule";
import { PRICE_UNIT_DECIMALS, expectedOut, pairPrice, shiftPrice } from "../lib/terms";
import type { OrderSide } from "../types";
import { useOpenOrders } from "./use-job-lists";
import { usePlaceOrder } from "./use-place-order";

const MAX_OPEN = 3;

export type LivePrice =
  { status: "loading" } | { status: "missing" } | { status: "ready"; price: bigint };

export type PickingSide = "sell" | "buy";

function plainAmount(value: bigint, decimals: number) {
  return formatAmount(value, decimals, decimals).replaceAll(",", "");
}

export function useLimitForm() {
  const [sellKey, setSellKey] = useState("USDT");
  const [buyKey, setBuyKey] = useState("BTC");
  const [side, setSide] = useState<OrderSide>("buy");
  const [amountText, setAmountText] = useState("");
  const [priceText, setPriceText] = useState("");
  const [expiry, setExpiry] = useState<ExpiryChoice>("1d");
  const [picking, setPicking] = useState<PickingSide | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const prices = useLivePrices();
  const orders = useOpenOrders();
  const sell = findToken(sellKey);
  const buy = findToken(buyKey);
  const balance = useHiddenBalance(sell);
  const place = usePlaceOrder(() => {
    setAmountText("");
    setPriceText("");
  });

  const base = side === "sell" ? sell : buy;
  const quote = side === "sell" ? buy : sell;
  let live: LivePrice = { status: "loading" };
  if (prices.status === "failed") live = { status: "missing" };
  else if (prices.status === "ready" && base && quote) {
    const basePrice = priceOf(base, prices.prices);
    const quotePrice = priceOf(quote, prices.prices);
    live =
      basePrice && quotePrice
        ? { status: "ready", price: pairPrice(basePrice, quotePrice) }
        : { status: "missing" };
  }

  const amount = sell ? parseAmount(amountText, sell.decimals) : null;
  const limitPrice = parseAmount(priceText, PRICE_UNIT_DECIMALS);
  const hasPrice = limitPrice !== null && limitPrice > 0n;
  const expected =
    sell && buy && amount && hasPrice
      ? expectedOut({
          amount,
          limitPrice,
          side,
          sellDecimals: sell.decimals,
          buyDecimals: buy.decimals,
        })
      : null;
  const full = orders.status === "ready" && orders.items.length >= MAX_OPEN;
  const button = chooseFormButton({
    sell,
    buy,
    amount,
    problem: hasPrice ? null : { kind: "enter-price" },
    wallet: wallet.state.status,
    balance,
    full,
  });

  function typeAmount(text: string) {
    if (isAmountInput(text)) setAmountText(text);
  }

  function typePrice(text: string) {
    if (isAmountInput(text)) setPriceText(text);
  }

  function pickPercent(percent: number) {
    if (live.status !== "ready") return;
    setPriceText(plainAmount(shiftPrice(live.price, percent), PRICE_UNIT_DECIMALS));
  }

  function switchSide(next: OrderSide) {
    setSide(next);
    setPriceText("");
  }

  function pick(token: AppToken) {
    if (picking === "sell") {
      if (token.key === buyKey) setBuyKey(sellKey);
      setSellKey(token.key);
      setAmountText("");
    } else if (picking === "buy") {
      if (token.key === sellKey) setSellKey(buyKey);
      setBuyKey(token.key);
    }
    setPriceText("");
    setPicking(null);
  }

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && sell && buy && amount && limitPrice) {
      place.start({
        sell,
        buy,
        side,
        amount,
        limitPrice,
        expiresAt: orderExpiry(BigInt(Math.floor(Date.now() / 1000)), expiry),
      });
    }
  }

  return {
    sell,
    buy,
    base,
    quote,
    side,
    switchSide,
    amountText,
    typeAmount,
    priceText,
    typePrice,
    pickPercent,
    live,
    expected,
    expiry,
    setExpiry,
    balance,
    button,
    press,
    picking,
    setPicking,
    pick,
    connectOpen,
    setConnectOpen,
    wallet,
    working: place.working,
    workingLabel: place.label,
  };
}
