import Image from "next/image";
import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/button";
import { WrenchIcon } from "@/components/ui/icons";
import { appTokens } from "@/config/tokens";
import { landingCopy } from "../copy";
import { NetworkCard } from "./network-card";
import { SectionHeading } from "./section-heading";
import { TokenMarquee } from "./token-marquee";

const copy = landingCopy.builtOn;

const COUNT_STYLE = { "--count-to": appTokens.length } as CSSProperties;

export function BuiltOn() {
  return (
    <section
      aria-labelledby="built-on-heading"
      className="group/built flex flex-col items-center gap-12 py-8 text-center sm:gap-16 sm:py-16"
    >
      <div className="flex reveal flex-col items-center gap-5">
        <SectionHeading id="built-on-heading" className="max-w-3xl">
          {copy.title}
        </SectionHeading>
        <p className="max-w-lg text-lg text-muted-foreground sm:text-xl">{copy.body}</p>
      </div>
      <div className="grid w-full reveal items-stretch gap-6 lg:grid-cols-[1fr_minmax(120px,200px)_1fr]">
        <NetworkCard
          tone="zama"
          name={copy.zama.name}
          line={copy.zama.line}
          mark={
            <Image
              unoptimized
              src="/brands/zama-mark-yellow-square.svg"
              alt=""
              width={56}
              height={56}
              className="rounded-[14px]"
            />
          }
          logo={
            <>
              <Image
                unoptimized
                src="/brands/zama-wordmark-black.svg"
                alt={copy.zama.name}
                width={116}
                height={24}
                className="h-7 w-auto dark:hidden"
              />
              <Image
                unoptimized
                src="/brands/zama-wordmark-white.svg"
                alt={copy.zama.name}
                width={116}
                height={24}
                className="hidden h-7 w-auto dark:block"
              />
            </>
          }
        />
        <div aria-hidden className="relative flex items-center justify-center lg:h-auto">
          <span className="absolute -inset-x-16 top-1/2 hidden h-px -translate-y-1/2 lg:block">
            <svg
              className="h-2 w-full -translate-y-1/2 text-border transition-colors duration-500 group-has-[[data-tone=bnb]:hover]/built:text-bnb group-has-[[data-tone=zama]:hover]/built:text-zama"
              preserveAspectRatio="none"
              viewBox="0 0 100 2"
            >
              <line
                x1="0"
                y1="1"
                x2="100"
                y2="1"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="6 6"
                vectorEffect="non-scaling-stroke"
                className="animate-dash-flow"
              />
            </svg>
            <span className="absolute inset-0 animate-travel">
              <span className="absolute top-0 left-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-float" />
            </span>
          </span>
          <span className="relative z-10 inline-flex size-12 items-center justify-center rounded-full bg-surface font-heading text-sm font-semibold text-muted-foreground shadow-tile">
            {copy.plus}
          </span>
        </div>
        <NetworkCard
          tone="bnb"
          name={copy.bnb.name}
          line={copy.bnb.line}
          mark={<Image unoptimized src="/tokens/bnb.svg" alt="" width={56} height={56} />}
          logo={
            <span className="font-heading text-3xl font-semibold tracking-[-0.03em] text-foreground">
              {copy.bnb.name}
            </span>
          }
        />
      </div>
      <div className="flex w-full reveal flex-col items-center gap-6">
        <p className="flex flex-col items-center gap-1">
          <span
            aria-hidden
            style={COUNT_STYLE}
            className="count-up font-heading text-6xl font-semibold tracking-[-0.04em] text-foreground tabular-nums sm:text-7xl"
          />
          <span className="sr-only">{appTokens.length}</span>
          <span className="text-lg text-muted-foreground">{copy.tokensLabel}</span>
        </p>
        <TokenMarquee tokens={appTokens} />
      </div>
      <ButtonLink href="/developers" size="hero" className="reveal">
        <WrenchIcon />
        {copy.cta}
      </ButtonLink>
    </section>
  );
}
