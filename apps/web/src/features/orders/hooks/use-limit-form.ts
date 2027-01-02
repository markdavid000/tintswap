"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { useHiddenBalance } from "@/hooks/use-hidden-balance";
import { useLivePrices } from "@/hooks/use-live-prices";
import { useWallet } from "@/hooks/use-wallet";
import type { ConfirmMode } from "@/hooks/use-wallet-batch";
import { isAmountInput, parseAmount } from "@/lib/amount";
import { priceOf } from "@/lib/price-book";
import { chooseFormButton } from "../lib/form-button";
import { type ExpiryChoice, orderExpiry } from "../lib/schedule";
import {
  PRICE_DECIMALS,
  expectedOut,
  invertPrice,
  pairPrice,
  priceText,
  shiftPrice,
} from "../lib/terms";
import { useOpenOrders } from "./use-job-lists";
import { usePlaceOrder } from "./use-place-order";

const MAX_OPEN = 3;

export type LimitPicking = "sell" | "buy";

export function useLimitForm(onPlaced?: () => void) {
  const [sellKey, setSellKey] = useState("BTC");
  const [buyKey, setBuyKey] = useState("USDT");
  const [inverted, setInverted] = useState(false);
  const [amountText, setAmountText] = useState("");
  const [typedPrice, setTypedPrice] = useState<string | null>(null);
  const [shift, setShift] = useState<number | null>(0);
  const [expiry, setExpiry] = useState<ExpiryChoice>("7d");
  const [picking, setPicking] = useState<LimitPicking | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const prices = useLivePrices();
  const orders = useOpenOrders();
  const sell = findToken(sellKey);
  const buy = findToken(buyKey);
  const base = inverted ? buy : sell;
  const quote = inverted ? sell : buy;
  const balance = useHiddenBalance(sell);
  const place = usePlaceOrder(() => {
    setAmountText("");
    setTypedPrice(null);
    setShift(0);
    onPlaced?.();
  });

  let market: bigint | null = null;
  if (prices.status === "ready" && base && quote) {
    const basePrice = priceOf(base, prices.prices);
    const quotePrice = priceOf(quote, prices.prices);
    if (basePrice && quotePrice) market = pairPrice(basePrice, quotePrice);
  }
  const shown =
    typedPrice ?? (market !== null && shift !== null ? priceText(shiftPrice(market, shift)) : "");
  const price = parseAmount(shown, PRICE_DECIMALS);
  const hasPrice = price !== null && price > 0n;
  const rate = hasPrice ? (inverted ? invertPrice(price) : price) : null;
  const amount = sell ? parseAmount(amountText, sell.decimals) : null;
  const expected =
    sell && buy && amount && rate
      ? expectedOut({ amount, rate, sellDecimals: sell.decimals, buyDecimals: buy.decimals })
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
    if (!isAmountInput(text)) return;
    setTypedPrice(text);
    setShift(null);
  }

  function pickShift(percent: number) {
    setTypedPrice(null);
    setShift(percent);
  }

  function flipPrice() {
    setInverted(!inverted);
    setTypedPrice(null);
    setShift(0);
  }

  function flipTokens() {
    setSellKey(buyKey);
    setBuyKey(sellKey);
    setAmountText("");
    setTypedPrice(null);
    setShift(0);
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
    setTypedPrice(null);
    setShift(0);
    setPicking(null);
  }

  function press(mode: ConfirmMode = "auto") {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && sell && buy && amount && rate) {
      place.start(
        {
          sell,
          buy,
          amount,
          rate,
          expiresAt: orderExpiry(BigInt(Math.floor(Date.now() / 1000)), expiry),
        },
        mode
      );
    }
  }

  return {
    sell,
    buy,
    base,
    quote,
    inverted,
    flipPrice,
    flipTokens,
    amountText,
    typeAmount,
    shown,
    typePrice,
    shift,
    pickShift,
    hasMarket: market !== null,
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
    pressSteps: place.offerSteps ? () => press("steps") : null,
    workingLabel: place.label,
  };
}
