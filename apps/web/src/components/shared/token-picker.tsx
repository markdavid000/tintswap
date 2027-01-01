"use client";

import Link from "next/link";
import { useState } from "react";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import {
  type AppToken,
  SWAP_POOL_ORDER,
  type SwapPool,
  type TokenGroup,
  listedTokens,
} from "@/config/tokens";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SearchIcon } from "@/components/ui/icons";
import { type HiddenBalances, useHiddenBalances } from "@/hooks/use-hidden-balances";
import { visibleSymbol } from "@/hooks/use-public-balance";
import { type PublicBalances, usePublicBalances } from "@/hooks/use-public-balances";
import { formatAmount } from "@/lib/amount";
import { sharedCopy } from "./copy";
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
  disabled: boolean;
  onPick: () => void;
}

function TokenRow({ token, side, selected, amount, disabled, onPick }: TokenRowProps) {
  return (
    <li>
      <button
        type="button"
        aria-current={selected}
        disabled={disabled}
        onClick={onPick}
        className="flex h-[58px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent aria-[current=true]:bg-accent-soft"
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

const subheading = "px-3 pt-2 pb-1 text-sm font-semibold text-faint-foreground";

interface TokenListProps {
  side: TokenSide;
  search: string;
  selected: string | null;
  onPick: (token: AppToken) => void;
  pools: readonly SwapPool[];
  lock: SwapPool | null;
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
  pools,
  lock,
  empty,
  known,
  amountOf,
}: TokenListProps & {
  empty: boolean;
  known: boolean;
  amountOf: (token: AppToken) => bigint | "sealed" | undefined;
}) {
  const shown = listedTokens.filter(
    (token) => pools.includes(token.pool) && matches(token, search)
  );
  const sections = SWAP_POOL_ORDER.filter((pool) => shown.some((token) => token.pool === pool));
  const titled = sections.length > 1;

  function rows(tokens: readonly AppToken[], disabled: boolean) {
    return (
      <ul>
        {tokens.map((token) => (
          <TokenRow
            key={token.key}
            token={token}
            side={side}
            amount={amountOf(token)}
            selected={token.key === selected}
            disabled={disabled}
            onPick={() => onPick(token)}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
      {empty && (
        <div className="mx-3 mt-1 mb-2 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-[15px]">
          <span className="text-muted-foreground">
            {side === "visible" ? sharedCopy.noVisibleHoldings : sharedCopy.noHoldings}
          </span>
          <Link href="/faucet" className="shrink-0 font-semibold text-foreground hover:underline">
            {sharedCopy.getTokens}
          </Link>
        </div>
      )}
      {shown.length === 0 && (
        <p className="px-3 py-8 text-center text-muted-foreground">{sharedCopy.noTokenFound}</p>
      )}
      {sections.map((pool) => {
        const tokens = shown.filter((token) => token.pool === pool);
        const locked = lock !== null && lock !== pool;
        const noneHeld =
          pool === "bnb-chain" && known && tokens.every((token) => amountOf(token) === undefined);
        return (
          <section key={pool} aria-label={sharedCopy.pools[pool]}>
            {titled && <h3 className={heading}>{sharedCopy.pools[pool]}</h3>}
            {locked && lock && (
              <p className="px-3 pb-1 text-[15px] text-muted-foreground">
                {sharedCopy.lockedTo[lock]}
              </p>
            )}
            {noneHeld && !locked && (
              <div className="mx-3 mt-1 mb-2 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-[15px]">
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
            {pool === "bnb-chain"
              ? rows(tokens, locked)
              : GROUP_ORDER.map((group) => {
                  const grouped = tokens.filter((token) => token.group === group);
                  if (grouped.length === 0) return null;
                  return (
                    <section key={group} aria-label={sharedCopy.groups[group]}>
                      {titled ? (
                        <h4 className={subheading}>{sharedCopy.groups[group]}</h4>
                      ) : (
                        <h3 className={heading}>{sharedCopy.groups[group]}</h3>
                      )}
                      {rows(grouped, locked)}
                    </section>
                  );
                })}
          </section>
        );
      })}
    </div>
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
  function change(next: boolean) {
    if (!next) setSearch("");
    onOpenChange(next);
  }

  function pick(token: AppToken) {
    onPick(token);
    change(false);
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="flex max-h-[80dvh] flex-col gap-3 p-0 sm:max-h-[640px]">
        <div className="px-5 pt-5">
          <DialogTitle className="text-lg font-semibold">{sharedCopy.chooseToken}</DialogTitle>
          <DialogDescription className="sr-only">{sharedCopy.searchTokens}</DialogDescription>
          <div className="relative mt-4">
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
          <VisibleTokenList
            search={search}
            selected={selected}
            onPick={pick}
            pools={pools}
            lock={lock}
          />
        ) : (
          <HiddenTokenList
            search={search}
            selected={selected}
            onPick={pick}
            pools={pools}
            lock={lock}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
