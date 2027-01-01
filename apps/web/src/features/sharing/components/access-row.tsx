"use client";

import { cn } from "cn";
import type { Address } from "viem";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { Button } from "@/components/ui/button";
import { shortAddress } from "@/lib/address";
import { sharingCopy } from "../copy";
import { useAccessRow } from "../hooks/use-access-row";
import { formatEnd } from "../lib/durations";

const copy = sharingCopy.access;

interface AccessRowProps {
  owner: Address;
  delegate: Address;
  onForget: (delegate: Address) => void;
}

export function AccessRow({ owner, delegate, onForget }: AccessRowProps) {
  const row = useAccessRow(owner, delegate, () => onForget(delegate));
  const state = row.state;

  let detail: string;
  if (state.status === "loading") detail = copy.checking;
  else if (state.status === "failed") detail = copy.failed;
  else if (state.status === "none") detail = copy.none;
  else if (state.status === "ended") detail = copy.ended(formatEnd(state.on));
  else if (state.end.kind === "forever") detail = copy.activeForever;
  else detail = copy.activeUntil(formatEnd(state.end.date));

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[16px] px-3 py-3 hover:bg-surface-2">
      <AddressAvatar address={delegate} className="size-10 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-base font-semibold">
          {shortAddress(delegate)}
        </span>
        <span
          aria-live="polite"
          className={cn(
            "block text-sm",
            state.status === "active" ? "text-success" : "text-muted-foreground"
          )}
        >
          {detail}
        </span>
      </span>
      {state.status === "failed" && (
        <Button size="chip" variant="outline" onClick={state.retry}>
          {copy.retry}
        </Button>
      )}
      {state.status === "active" && (
        <Button size="chip" variant="outline" disabled={row.removing} onClick={row.revoke}>
          {row.removing ? row.removingLabel : copy.remove}
        </Button>
      )}
      {(state.status === "ended" || state.status === "none") && (
        <Button size="chip" variant="ghost" onClick={() => onForget(delegate)}>
          {copy.forget}
        </Button>
      )}
    </li>
  );
}
