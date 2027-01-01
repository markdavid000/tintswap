"use client";

import { Button } from "@/components/ui/button";
import { CheckCircleIcon } from "@/components/ui/icons";
import type { WalletState } from "@/hooks/use-wallet";
import { shortAddress } from "@/lib/address";
import { startCopy } from "../copy";

const copy = startCopy.wallet;

interface WalletStepProps {
  state: WalletState;
  connecting: boolean;
  onTryGuest: () => void;
  onConnect: () => void;
  onSwitch: () => void;
}

export function WalletStep({
  state,
  connecting,
  onTryGuest,
  onConnect,
  onSwitch,
}: WalletStepProps) {
  if (state.status === "loading") {
    return (
      <span role="status" className="flex">
        <span className="sr-only">{copy.checking}</span>
        <span
          aria-hidden
          className="h-10 w-44 animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none"
        />
      </span>
    );
  }
  if (state.status === "connected") {
    return (
      <span className="inline-flex items-center gap-2 font-semibold text-success">
        <CheckCircleIcon className="size-5" />
        {copy.connected(shortAddress(state.address))}
      </span>
    );
  }
  if (state.status === "wrong-network") {
    return (
      <Button variant="outline" onClick={onSwitch} className="w-fit">
        {copy.switchNetwork}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button disabled={connecting} onClick={onTryGuest}>
        {copy.guest}
      </Button>
      <Button variant="outline" disabled={connecting} onClick={onConnect}>
        {copy.connect}
      </Button>
    </div>
  );
}
