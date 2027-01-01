import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightUpIcon, SwitchIcon } from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { LandingImage } from "./landing-image";
import { SectionHeading } from "./section-heading";

const copy = landingCopy.closing;

export function Closing() {
  return (
    <section
      aria-labelledby="closing-heading"
      className="relative isolate flex reveal flex-col lg:min-h-[600px] lg:justify-center"
    >
      <div className="relative aspect-[16/10] feather lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:aspect-auto lg:w-[64%] lg:feather-left">
        <LandingImage
          name="closing"
          alt={copy.image}
          sizes="(min-width: 1024px) 720px, 100vw"
          dark
          className="parallax object-[82%_center]"
        />
      </div>
      <div className="flex flex-col items-start gap-7 pt-4 lg:max-w-[520px] lg:pt-0">
        <SectionHeading id="closing-heading">{copy.title}</SectionHeading>
        <p className="text-lg text-muted-foreground sm:text-xl">{copy.body}</p>
        <ol className="flex w-full flex-col gap-2">
          {copy.steps.map((step, index) => (
            <li key={step.href}>
              <Link
                href={step.href}
                className="group flex items-center gap-4 rounded-[20px] bg-surface/80 px-4 py-3 shadow-tile backdrop-blur-md transition duration-300 ease-(--ease-out-soft) outline-none hover:translate-x-1.5 hover:bg-surface focus-visible:ring-4 focus-visible:ring-accent/25 motion-reduce:hover:translate-x-0"
              >
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-heading font-semibold text-accent-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="flex-1 text-lg font-semibold text-foreground">{step.title}</span>
                <ArrowRightUpIcon className="size-5 text-faint-foreground transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
              </Link>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/swap" size="hero">
            <SwitchIcon />
            {copy.swap}
          </ButtonLink>
          <ButtonLink href="/faucet" size="hero" variant="outline">
            {copy.faucet}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
