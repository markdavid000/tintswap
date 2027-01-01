import { cn } from "cn";
import { sharedCopy } from "./copy";

const PULSE = "animate-pulse motion-reduce:animate-none";

export function Pulse({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block rounded-full bg-surface-2", PULSE, className)} />;
}

export function WalletCheckingPill({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label={sharedCopy.wallet.checking}
      className={cn("block h-10 w-36 rounded-full bg-surface-2", PULSE, className)}
    />
  );
}

export function WalletCheckingPanel() {
  return (
    <div
      role="status"
      aria-label={sharedCopy.wallet.checking}
      className={cn("h-64 rounded-[24px] bg-surface-2", PULSE)}
    />
  );
}

export function WalletCheckingLabel() {
  return (
    <>
      <span className="sr-only">{sharedCopy.wallet.checking}</span>
      <Pulse className="h-4 w-32 bg-current opacity-20" />
    </>
  );
}
