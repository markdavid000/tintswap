import { cn } from "cn";
import type { Address } from "viem";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { shortAddress } from "@/lib/address";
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
    <span className={cn("inline-flex min-w-0 items-center gap-1", className)}>
      <code
        title={address}
        className="font-mono text-[13px] whitespace-nowrap text-foreground tabular-nums"
      >
        <span aria-hidden>{shortAddress(address)}</span>
        <span className="sr-only">{address}</span>
      </code>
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
