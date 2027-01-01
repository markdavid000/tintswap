"use client";

import { cn } from "cn";
import { type ReactNode, useState } from "react";
import { Segmented } from "@/components/shared/segmented";
import { Tint } from "@/components/shared/tint";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightUpIcon, EyeClosedIcon, EyeIcon, SwitchIcon } from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { SectionHeading } from "./section-heading";
import { TiltScene } from "./tilt-scene";

const copy = landingCopy.whoSees;

type View = "you" | "everyone";

const VIEWS: readonly { value: View; label: string; icon: ReactNode }[] = [
  {
    value: "you",
    label: copy.views.you,
    icon: (
      <>
        <EyeIcon className="size-4" />
        {copy.views.you}
      </>
    ),
  },
  {
    value: "everyone",
    label: copy.views.everyone,
    icon: (
      <>
        <EyeClosedIcon className="size-4" />
        {copy.views.everyone}
      </>
    ),
  },
];

const ROWS = [
  { label: copy.sold, value: copy.soldValue, hidden: true },
  { label: copy.got, value: copy.gotValue, hidden: true },
  { label: copy.direction, value: copy.directionValue, hidden: true },
  { label: copy.when, value: copy.whenValue, hidden: false },
  { label: copy.status, value: copy.statusValue, hidden: false },
] as const;

export function WhoSees() {
  const [view, setView] = useState<View>("you");
  const sealed = view === "everyone";
  return (
    <section aria-labelledby="who-sees-heading" className="relative isolate reveal py-16 sm:py-24">
      <div aria-hidden className="absolute inset-x-0 -inset-y-16 -z-10 feather">
        <span className="absolute top-[8%] left-[6%] size-[55%] animate-gradient-drift rounded-full bg-pastel-lilac blur-3xl" />
        <span className="absolute right-[6%] bottom-[8%] size-[55%] animate-gradient-drift rounded-full bg-pastel-mint blur-3xl [animation-delay:-9s]" />
        <span className="absolute top-[25%] left-[30%] size-[40%] animate-gradient-drift rounded-full bg-pastel-peach blur-3xl [animation-delay:-4s]" />
      </div>
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col items-start gap-6">
          <SectionHeading id="who-sees-heading">{copy.title}</SectionHeading>
          <p className="max-w-md text-lg text-muted-foreground sm:text-xl">{copy.body}</p>
          <Segmented
            label={copy.viewLabel}
            value={view}
            options={VIEWS}
            onChange={setView}
            className="w-full max-w-md shadow-tile [&_button]:h-12 [&_button]:text-base"
          />
          <ButtonLink href="/how-it-works" size="hero" className="mt-2">
            <ArrowRightUpIcon />
            {copy.cta}
          </ButtonLink>
        </div>
        <TiltScene className="mx-auto w-full max-w-md py-6">
          <div
            data-view={view}
            className="tilt-3d relative rounded-[28px] bg-surface p-6 shadow-depth sm:p-8"
          >
            <div className="depth-layer">
              <div className="mb-6 flex items-center justify-between">
                <span className="inline-flex items-center gap-3 font-heading text-xl font-semibold text-foreground">
                  <span className="icon-tinted inline-flex size-11 items-center justify-center rounded-full bg-surface-2">
                    <SwitchIcon className="size-5" />
                  </span>
                  {copy.receipt}
                </span>
                <span
                  className={cn(
                    "inline-flex size-10 items-center justify-center rounded-full transition-colors duration-300",
                    sealed ? "bg-hidden-soft text-muted-foreground" : "bg-success-soft text-success"
                  )}
                >
                  {sealed ? <EyeClosedIcon className="size-5" /> : <EyeIcon className="size-5" />}
                </span>
              </div>
              <dl className="flex flex-col divide-y divide-border">
                {ROWS.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-4">
                    <dt className="text-[15px] text-muted-foreground sm:text-base">{row.label}</dt>
                    <dd className="text-lg font-semibold text-foreground tabular-nums">
                      <Tint sealed={sealed && row.hidden}>{row.value}</Tint>
                    </dd>
                  </div>
                ))}
              </dl>
              <p
                aria-live="polite"
                className={cn(
                  "mt-6 rounded-[18px] px-4 py-3 text-[15px] transition-colors duration-300 sm:text-base",
                  sealed ? "bg-hidden-soft text-muted-foreground" : "bg-success-soft text-success"
                )}
              >
                {sealed ? copy.everyoneNote : copy.youNote}
              </p>
            </div>
          </div>
        </TiltScene>
      </div>
    </section>
  );
}
