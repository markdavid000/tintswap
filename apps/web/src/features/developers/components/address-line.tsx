import { cn } from "cn";
import type { Address } from "viem";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { developersCopy as copy } from "../copy";
import { explorerAddressUrl } from "../lib/directory";
import { CopyButton } from "./copy-button";

interface AddressLineProps {
  address: Address;
  name: string;
  className?: string;
}

export function AddressLine({ address, name, className }: AddressLineProps) {
  return (
    <span className={cn("flex min-w-0 items-center gap-1", className)}>
      <span className="min-w-0 flex-1 [scrollbar-width:thin] overflow-x-auto overscroll-x-contain">
        <code
          data-address
          className="font-mono text-[13px] whitespace-nowrap text-foreground tabular-nums"
        >
          {address}
        </code>
      </span>
      <span className="inline-flex shrink-0 items-center">
        <CopyButton text={address} label={copy.copyAddress(name)} done={copy.copied} />
        <a
          href={explorerAddressUrl(address)}
          aria-label={copy.openExplorer(name)}
          title={copy.openExplorer(name)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
        >
          <ArrowRightUpIcon className="size-4" />
        </a>
      </span>
    </span>
  );
}
