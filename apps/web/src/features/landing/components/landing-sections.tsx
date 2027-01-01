import { cn } from "cn";
import Link from "next/link";
import type { ComponentType } from "react";
import { Tint } from "@/components/shared/tint";
import { ButtonLink } from "@/components/ui/button";
import {
  ArrowRightUpIcon,
  ChartIcon,
  ClockIcon,
  DocumentIcon,
  EyeClosedIcon,
  EyeIcon,
  ShieldCheckIcon,
  SwitchIcon,
} from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { LandingImage } from "./landing-image";

const copy = landingCopy;

const SECTION_HEADING =
  "text-3xl font-semibold text-balance tracking-[-0.03em] text-foreground sm:text-5xl";

const FEATURE_VISUALS: readonly (
  { kind: "image"; name: string } | { kind: "icon"; Icon: ComponentType<{ className?: string }> }
)[] = [
  { kind: "image", name: "shield" },
  { kind: "image", name: "send" },
  { kind: "icon", Icon: ChartIcon },
  { kind: "icon", Icon: ClockIcon },
  { kind: "icon", Icon: ShieldCheckIcon },
  { kind: "icon", Icon: DocumentIcon },
];

function HiddenSwaps() {
  return (
    <section
      aria-labelledby="hidden-swaps-heading"
      className="grid reveal items-center gap-10 lg:grid-cols-2 lg:gap-16"
    >
      <div className="flex flex-col items-start gap-5">
        <h2 id="hidden-swaps-heading" className={SECTION_HEADING}>
          {copy.hiddenSwaps.title}
        </h2>
        <p className="max-w-md text-lg text-muted-foreground">{copy.hiddenSwaps.body}</p>
        <ButtonLink href="/swap" variant="soft">
          <SwitchIcon className="size-4" />
          {copy.hiddenSwaps.cta}
        </ButtonLink>
      </div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-surface-2 shadow-card">
        <LandingImage name="hidden-swaps" sizes="(min-width: 1024px) 560px, 100vw" />
      </div>
    </section>
  );
}

function Features() {
  return (
    <section aria-labelledby="features-heading" className="flex flex-col gap-10">
      <h2 id="features-heading" className={cn(SECTION_HEADING, "reveal")}>
        {copy.features.title}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {copy.features.items.map((item, index) => {
          const visual = FEATURE_VISUALS[index];
          const wide = visual?.kind === "image";
          return (
            <li key={item.href} className={cn("reveal", wide && "lg:col-span-2")}>
              <Link
                href={item.href}
                className="group flex h-full flex-col overflow-hidden rounded-[24px] bg-surface-2 transition-colors duration-200 outline-none hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25"
              >
                {visual?.kind === "image" ? (
                  <span className="relative block aspect-[16/9] overflow-hidden">
                    <LandingImage
                      name={visual.name}
                      sizes="(min-width: 1024px) 540px, (min-width: 640px) 50vw, 100vw"
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </span>
                ) : null}
                <span className="flex flex-1 flex-col gap-2 p-6">
                  {visual?.kind === "icon" ? (
                    <span className="icon-tinted mb-6 inline-flex size-11 items-center justify-center rounded-full bg-surface text-foreground shadow-tile">
                      <visual.Icon className="size-5" />
                    </span>
                  ) : null}
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-heading text-xl font-semibold text-foreground">
                      {item.title}
                    </span>
                    <ArrowRightUpIcon className="mt-1 size-5 text-faint-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
                  </span>
                  <span className="text-[15px] text-muted-foreground sm:text-base">
                    {item.body}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WhoSees() {
  return (
    <section
      aria-labelledby="who-sees-heading"
      className="mx-auto flex w-full max-w-3xl reveal flex-col items-center gap-8 text-center"
    >
      <h2 id="who-sees-heading" className={SECTION_HEADING}>
        {copy.whoSees.title}
      </h2>
      <div className="grid w-full gap-4 text-left sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-[24px] bg-success-soft p-6">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-success">
            <EyeIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] text-muted-foreground sm:text-base">
              {copy.whoSees.you}
            </span>
            <span className="text-2xl font-semibold text-success">{copy.whoSees.youValue}</span>
          </span>
        </div>
        <div className="flex items-center gap-4 rounded-[24px] bg-hidden-soft p-6">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-muted-foreground">
            <EyeClosedIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] text-muted-foreground sm:text-base">
              {copy.whoSees.everyone}
            </span>
            <Tint sealed className="text-2xl font-semibold text-foreground">
              {copy.whoSees.youValue}
            </Tint>
          </span>
        </div>
      </div>
      <ButtonLink href="/how-it-works" variant="outline">
        {copy.whoSees.cta}
      </ButtonLink>
    </section>
  );
}

function BuiltOn() {
  return (
    <section
      aria-labelledby="built-on-heading"
      className="flex reveal flex-col items-center gap-4 text-center"
    >
      <h2 id="built-on-heading" className="text-base font-semibold text-muted-foreground">
        {copy.builtOn.title}
      </h2>
      <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-2">
        {copy.builtOn.names.map((name) => (
          <li
            key={name}
            className="font-heading text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl"
          >
            {name}
          </li>
        ))}
      </ul>
      <Link
        href="/developers"
        className="inline-flex items-center gap-1 rounded-full text-base font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
      >
        {copy.builtOn.cta}
        <ArrowRightUpIcon className="size-4" />
      </Link>
    </section>
  );
}

function Closing() {
  return (
    <section
      aria-labelledby="closing-heading"
      className="relative isolate flex reveal flex-col overflow-hidden rounded-[24px] bg-surface-2 lg:min-h-[420px] lg:justify-center"
    >
      <div className="relative aspect-[16/9] lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto">
        <LandingImage
          name="closing"
          sizes="(min-width: 1120px) 1088px, 100vw"
          className="lg:object-right"
        />
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 hidden bg-linear-to-r from-surface-2 via-surface-2/70 to-transparent to-70% lg:block"
      />
      <div className="flex flex-col items-start gap-6 p-8 sm:p-12 lg:max-w-xl lg:p-16">
        <h2 id="closing-heading" className={SECTION_HEADING}>
          {copy.closing.title}
        </h2>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/swap" className="h-12 px-6">
            {copy.closing.swap}
          </ButtonLink>
          <ButtonLink href="/faucet" variant="outline" className="h-12 px-6">
            {copy.closing.faucet}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function LandingSections() {
  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-28 px-4 pt-12 pb-24 sm:gap-36 sm:pt-20">
      <HiddenSwaps />
      <Features />
      <WhoSees />
      <BuiltOn />
      <Closing />
    </div>
  );
}
