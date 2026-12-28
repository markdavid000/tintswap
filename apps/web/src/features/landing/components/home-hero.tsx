import { cn } from "cn";
import type { ReactNode } from "react";
import { landingCopy } from "../copy";

const WORD_DELAYS = [
  "[animation-delay:60ms]",
  "[animation-delay:140ms]",
  "[animation-delay:220ms]",
];

export function HomeHero({ trade }: { trade: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-[calc(100dvh-72px)] flex-col items-center overflow-hidden px-4 pt-10 pb-16 sm:pt-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] animate-enter-up bg-[radial-gradient(60%_60%_at_50%_0%,var(--accent-soft),transparent_70%)]"
      />
      <h1
        aria-label={landingCopy.headline}
        className="text-center text-4xl font-semibold tracking-[-0.035em] sm:text-6xl sm:whitespace-nowrap"
      >
        {landingCopy.headlineLead.map((word, index) => (
          <span
            key={word}
            aria-hidden
            className={cn("inline-block animate-word-rise", WORD_DELAYS[index])}
          >
            {word}&nbsp;
          </span>
        ))}
        <span
          aria-hidden
          className="relative inline-block animate-word-rise px-[0.16em] pb-[0.04em] text-accent-foreground [animation-delay:300ms]"
        >
          <span className="absolute inset-0 -z-10 animate-pill-in rounded-[0.24em] bg-accent shadow-glass [animation-delay:420ms]" />
          {landingCopy.headlineSpotlight}
        </span>
      </h1>
      <div className="pointer-events-none mt-10 w-full">{trade}</div>
      <p className="mt-8 max-w-xl animate-enter-up text-center text-lg text-muted-foreground [animation-delay:560ms]">
        {landingCopy.summary}
      </p>
      <p className="mt-auto pt-12 text-center text-sm text-faint-foreground">
        {landingCopy.notice}
      </p>
    </main>
  );
}
