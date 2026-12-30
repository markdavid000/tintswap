import { Button } from "@/components/ui/button";
import { faucetCopy } from "../copy";
import type { FaucetBar } from "../hooks/use-faucet";

interface ClaimBarProps {
  bar: FaucetBar;
  claiming: boolean;
  claimLabel: string;
  onPress: () => void;
  onClear: () => void;
}

function label(bar: FaucetBar) {
  if (bar.kind === "connect") return faucetCopy.bar.connect;
  if (bar.kind === "switch") return faucetCopy.bar.switchNetwork;
  return faucetCopy.bar.claim(bar.count);
}

export function ClaimBar({ bar, claiming, claimLabel, onPress, onClear }: ClaimBarProps) {
  return (
    <section
      aria-label={faucetCopy.selection}
      className="fixed bottom-6 left-1/2 z-40 flex w-[min(520px,calc(100vw-32px))] motion-pop -translate-x-1/2 items-center gap-3 rounded-[20px] bg-foreground py-2.5 pr-2.5 pl-4 text-background shadow-float"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-background/15 text-sm font-semibold">
        {bar.count}
      </span>
      <span className="flex-1 truncate text-sm font-semibold">
        {faucetCopy.selected(bar.count)}
      </span>
      <Button
        variant="ghost"
        size="pill"
        disabled={claiming}
        onClick={onClear}
        className="text-background/70 hover:bg-background/10 hover:text-background"
      >
        {faucetCopy.clear}
      </Button>
      <Button
        size="pill"
        disabled={claiming}
        onClick={onPress}
        className="bg-background text-foreground hover:bg-background/90 disabled:bg-background/30 disabled:text-background"
      >
        {claiming ? claimLabel : label(bar)}
      </Button>
    </section>
  );
}
