"use client";

import Link from "next/link";
import { useState } from "react";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import {
  type AppToken,
  SWAP_POOL_ORDER,
  type SwapPool,
  type TokenGroup,
  findToken,
  listedTokens,
} from "@/config/tokens";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SearchIcon } from "@/components/ui/icons";
import { type HiddenBalances, useHiddenBalances } from "@/hooks/use-hidden-balances";
import { visibleSymbol } from "@/hooks/use-public-balance";
import { type PublicBalances, usePublicBalances } from "@/hooks/use-public-balances";
import { formatAmount } from "@/lib/amount";
import { sharedCopy } from "./copy";
import { InfoTip } from "./info-tip";
import { Segmented } from "./segmented";
import { Tint } from "./tint";
import { TokenIcon } from "./token-icon";

const GROUP_ORDER: readonly TokenGroup[] = ["dollars", "crypto", "metals", "currencies", "stocks"];

type TokenSide = "hidden" | "visible";

interface TokenPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: string | null;
  onPick: (token: AppToken) => void;
  side?: TokenSide;
  pools?: readonly SwapPool[];
  lock?: SwapPool | null;
}

function matches(token: AppToken, search: string) {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return [token.name, token.symbol, token.publicSymbol].some((text) =>
    text.toLowerCase().includes(needle)
  );
}

interface TokenRowProps {
  token: AppToken;
  side: TokenSide;
  selected: boolean;
  amount: bigint | "sealed" | undefined;
  onPick: () => void;
}

function TokenRow({ token, side, selected, amount, onPick }: TokenRowProps) {
  return (
    <li>
      <button
        type="button"
        aria-current={selected}
        onClick={onPick}
        className="flex h-[58px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-surface-2 aria-[current=true]:bg-accent-soft"
      >
        <TokenIcon token={token} size={36} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold">{token.name}</span>
          <span className="text-sm text-muted-foreground">
            {side === "visible" ? visibleSymbol(token) : token.symbol}
          </span>
        </span>
        {amount === "sealed" && (
          <Tint sealed className="font-semibold">
            {null}
          </Tint>
        )}
        {typeof amount === "bigint" && (
          <span className="font-semibold tabular-nums">{formatAmount(amount, token.decimals)}</span>
        )}
      </button>
    </li>
  );
}

function heldVisible(holdings: PublicBalances, token: AppToken): bigint | undefined {
  if (holdings.status !== "ready") return undefined;
  const amount = holdings.amounts.get(token.key);
  return amount !== undefined && amount > 0n ? amount : undefined;
}

function held(holdings: HiddenBalances, token: AppToken): bigint | "sealed" | undefined {
  if (holdings.status === "sealed") return holdings.held.has(token.key) ? "sealed" : undefined;
  if (holdings.status !== "revealed") return undefined;
  const amount = holdings.amounts.get(token.key);
  return amount !== undefined && amount > 0n ? amount : undefined;
}

const heading =
  "px-3 pt-3 pb-1 font-sans text-sm font-semibold tracking-normal text-muted-foreground";

const note =
  "mx-3 mt-1 mb-2 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-[15px]";

function poolTokens(pool: SwapPool, search: string): readonly AppToken[] {
  return listedTokens.filter((token) => token.pool === pool && matches(token, search));
}

interface TokenListProps {
  side: TokenSide;
  search: string;
  selected: string | null;
  onPick: (token: AppToken) => void;
  pool: SwapPool;
  elsewhere: SwapPool | null;
  onShow: (pool: SwapPool) => void;
}

function HiddenTokenList(props: Omit<TokenListProps, "side">) {
  const holdings = useHiddenBalances();
  return (
    <TokenList
      {...props}
      side="hidden"
      empty={holdings.status === "empty"}
      known={["empty", "sealed", "revealed"].includes(holdings.status)}
      amountOf={(token) => held(holdings, token)}
    />
  );
}

function VisibleTokenList(props: Omit<TokenListProps, "side">) {
  const holdings = usePublicBalances();
  return (
    <TokenList
      {...props}
      side="visible"
      empty={holdings.status === "empty"}
      known={holdings.status === "empty" || holdings.status === "ready"}
      amountOf={(token) => heldVisible(holdings, token)}
    />
  );
}

function TokenList({
  side,
  search,
  selected,
  onPick,
  pool,
  elsewhere,
  onShow,
  empty,
  known,
  amountOf,
}: TokenListProps & {
  empty: boolean;
  known: boolean;
  amountOf: (token: AppToken) => bigint | "sealed" | undefined;
}) {
  const shown = poolTokens(pool, search);
  const noneHeld =
    pool === "bnb-chain" && known && shown.every((token) => amountOf(token) === undefined);

  function rows(tokens: readonly AppToken[]) {
    return (
      <ul>
        {tokens.map((token) => (
          <TokenRow
            key={token.key}
            token={token}
            side={side}
            amount={amountOf(token)}
            selected={token.key === selected}
            onPick={() => onPick(token)}
          />
        ))}
      </ul>
    );
  }

  return (
    <section
      key={pool}
      aria-label={sharedCopy.pools[pool]}
      className="min-h-0 flex-1 animate-fade-in-soft overflow-y-auto px-2 pb-3"
    >
      {empty && pool === "tintswap" && (
        <div className={note}>
          <span className="text-muted-foreground">
            {side === "visible" ? sharedCopy.noVisibleHoldings : sharedCopy.noHoldings}
          </span>
          <Link href="/faucet" className="shrink-0 font-semibold text-foreground hover:underline">
            {sharedCopy.getTokens}
          </Link>
        </div>
      )}
      {noneHeld && shown.length > 0 && (
        <div className={note}>
          <span className="text-muted-foreground">{sharedCopy.noBnbChainTokens}</span>
          <a
            href={OFFICIAL_FAUCET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-semibold text-foreground hover:underline"
          >
            {sharedCopy.getBnbChainTokens}
          </a>
        </div>
      )}
      {shown.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
          <p className="text-muted-foreground">{sharedCopy.noTokenFound}</p>
          {elsewhere && (
            <>
              <p className="text-[15px] text-muted-foreground">{sharedCopy.matchElsewhere}</p>
              <button
                type="button"
                onClick={() => onShow(elsewhere)}
                className="h-10 cursor-pointer rounded-full bg-surface-2 px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-surface-3"
              >
                {sharedCopy.foundIn[elsewhere]}
              </button>
            </>
          )}
        </div>
      )}
      {pool === "bnb-chain"
        ? rows(shown)
        : GROUP_ORDER.map((group) => {
            const grouped = shown.filter((token) => token.group === group);
            if (grouped.length === 0) return null;
            return (
              <section key={group} aria-label={sharedCopy.groups[group]}>
                <h3 className={heading}>{sharedCopy.groups[group]}</h3>
                {rows(grouped)}
              </section>
            );
          })}
    </section>
  );
}

function tabsFor(pools: readonly SwapPool[]): readonly SwapPool[] {
  return SWAP_POOL_ORDER.filter(
    (pool) => pools.includes(pool) && listedTokens.some((token) => token.pool === pool)
  );
}

export function TokenPicker({
  open,
  onOpenChange,
  selected,
  onPick,
  side = "hidden",
  pools = SWAP_POOL_ORDER,
  lock = null,
}: TokenPickerProps) {
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<SwapPool | null>(null);
  const tabs = tabsFor(pools);
  const fallback = findToken(selected)?.pool ?? tabs[0] ?? "tintswap";
  const wanted = lock ?? chosen ?? fallback;
  const pool = tabs.includes(wanted) ? wanted : (tabs[0] ?? "tintswap");
  const other = tabs.find((tab) => tab !== pool) ?? null;
  const elsewhere =
    other !== null &&
    lock === null &&
    search.trim() !== "" &&
    poolTokens(pool, search).length === 0 &&
    poolTokens(other, search).length > 0
      ? other
      : null;

  function change(next: boolean) {
    if (!next) {
      setSearch("");
      setChosen(null);
    }
    onOpenChange(next);
  }

  function pick(token: AppToken) {
    onPick(token);
    change(false);
  }

  const listProps = {
    search,
    selected,
    onPick: pick,
    pool,
    elsewhere,
    onShow: setChosen,
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="flex h-[min(80dvh,640px)] flex-col gap-3 p-0">
        <div className="px-5 pt-5">
          <DialogTitle className="text-lg font-semibold">{sharedCopy.chooseToken}</DialogTitle>
          <DialogDescription className="sr-only">{sharedCopy.searchTokens}</DialogDescription>
          {tabs.length > 1 && (
            <div className="mt-4 flex items-center gap-2">
              <Segmented
                label={sharedCopy.tabs.label}
                value={pool}
                onChange={setChosen}
                className="flex-1"
                options={tabs.map((tab) => ({
                  value: tab,
                  label: sharedCopy.tabs[tab],
                  icon: sharedCopy.tabs[tab],
                  disabled: lock !== null && lock !== tab,
                }))}
              />
              {lock && (
                <InfoTip label={sharedCopy.tabs.lockedInfo}>{sharedCopy.lockedTo[lock]}</InfoTip>
              )}
            </div>
          )}
          <div className="relative mt-3">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={sharedCopy.searchTokens}
              aria-label={sharedCopy.searchTokens}
              className="h-12 w-full rounded-2xl bg-surface-2 pr-4 pl-11 text-base outline-none placeholder:text-faint-foreground focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>
        </div>
        {side === "visible" ? (
          <VisibleTokenList {...listProps} />
        ) : (
          <HiddenTokenList {...listProps} />
        )}
      </DialogContent>
    </Dialog>
  );
}
