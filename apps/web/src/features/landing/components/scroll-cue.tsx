"use client";

import { ArrowDownIcon } from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { useScrollToSection } from "../hooks/use-scroll-to-section";

interface ScrollCueProps {
  target: string;
}

export function ScrollCue({ target }: ScrollCueProps) {
  const scrollToSection = useScrollToSection(target);
  return (
    <a
      href={`#${target}`}
      onClick={scrollToSection}
      className="group mt-auto inline-flex scroll-cue flex-col items-center gap-2 rounded-full px-4 pt-10 text-base font-semibold text-muted-foreground transition-colors duration-300 outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
    >
      {landingCopy.scrollCue}
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-surface-2 shadow-tile transition duration-300 ease-(--ease-out-soft) group-hover:translate-y-1">
        <ArrowDownIcon className="size-5" />
      </span>
    </a>
  );
}
