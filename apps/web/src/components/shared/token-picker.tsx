"use client";

import { useState } from "react";
import { type AppToken, type TokenGroup, appTokens } from "@/config/tokens";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SearchIcon } from "@/components/ui/icons";
import { sharedCopy } from "./copy";
import { TokenIcon } from "./token-icon";

const GROUP_ORDER: readonly TokenGroup[] = ["dollars", "crypto", "metals", "currencies", "stocks"];

interface TokenPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: string | null;
  onPick: (token: AppToken) => void;
}

function matches(token: AppToken, search: string) {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return [token.name, token.symbol, token.publicSymbol].some((text) =>
    text.toLowerCase().includes(needle)
  );
}

export function TokenPicker({ open, onOpenChange, selected, onPick }: TokenPickerProps) {
  const [search, setSearch] = useState("");
  const shown = appTokens.filter((token) => matches(token, search));

  function change(next: boolean) {
    if (!next) setSearch("");
    onOpenChange(next);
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
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {shown.length === 0 && (
            <p className="px-3 py-8 text-center text-muted-foreground">{sharedCopy.noTokenFound}</p>
          )}
          {GROUP_ORDER.map((group) => {
            const tokens = shown.filter((token) => token.group === group);
            if (tokens.length === 0) return null;
            return (
              <section key={group} aria-label={sharedCopy.groups[group]}>
                <h3 className="px-3 pt-3 pb-1 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                  {sharedCopy.groups[group]}
                </h3>
                <ul>
                  {tokens.map((token) => (
                    <li key={token.key}>
                      <button
                        type="button"
                        aria-current={token.key === selected}
                        onClick={() => {
                          onPick(token);
                          change(false);
                        }}
                        className="flex h-[58px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-surface-2 aria-[current=true]:bg-accent-soft"
                      >
                        <TokenIcon token={token} size={36} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-semibold">{token.name}</span>
                          <span className="text-sm text-muted-foreground">{token.symbol}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
