"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { InfoCircleIcon } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useHoverOpen } from "@/hooks/use-hover-open";

interface InfoTipProps {
  label: string;
  children: ReactNode;
  className?: string;
}

export function InfoTip({ label, children, className }: InfoTipProps) {
  const tip = useHoverOpen();
  return (
    <Popover open={tip.open} onOpenChange={tip.setOpen}>
      <PopoverTrigger
        aria-label={label}
        onMouseEnter={tip.show}
        onMouseLeave={tip.hideSoon}
        className={cn(
          "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 data-[state=open]:bg-surface-2 data-[state=open]:text-foreground",
          className
        )}
      >
        <InfoCircleIcon className="size-[18px]" />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        onMouseEnter={tip.show}
        onMouseLeave={tip.hideSoon}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-72 p-3.5 text-[15px] leading-snug text-muted-foreground"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
