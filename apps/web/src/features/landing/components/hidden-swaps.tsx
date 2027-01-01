import { Tint } from "@/components/shared/tint";
import { ButtonLink } from "@/components/ui/button";
import { EyeClosedIcon, EyeIcon, SwitchIcon } from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { DepthChip } from "./depth-chip";
import { LandingImage } from "./landing-image";
import { SectionHeading } from "./section-heading";
import { TiltScene } from "./tilt-scene";

const copy = landingCopy.hiddenSwaps;

export function HiddenSwaps() {
  return (
    <section
      id="hidden-swaps"
      aria-labelledby="hidden-swaps-heading"
      className="grid scroll-mt-24 items-center gap-12 lg:grid-cols-[5fr_6fr] lg:gap-16"
    >
      <div className="flex reveal flex-col items-start gap-6">
        <SectionHeading id="hidden-swaps-heading">{copy.title}</SectionHeading>
        <p className="max-w-md text-lg text-muted-foreground sm:text-xl">{copy.body}</p>
        <ButtonLink href="/swap" size="hero" className="mt-2">
          <SwitchIcon />
          {copy.cta}
        </ButtonLink>
      </div>
      <TiltScene className="relative reveal">
        <div className="relative aspect-[4/3] feather">
          <LandingImage
            name="hidden-swaps"
            alt={copy.image}
            sizes="(min-width: 1024px) 600px, 100vw"
            dark
            className="parallax"
          />
        </div>
        <DepthChip
          label={copy.youSee}
          className="top-[12%] left-0 sm:left-[2%]"
          icon={
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-success-soft text-success">
              <EyeIcon className="size-5" />
            </span>
          }
        >
          <span className="font-semibold text-foreground tabular-nums">{copy.chipValue}</span>
        </DepthChip>
        <DepthChip
          label={copy.othersSee}
          className="right-0 bottom-[12%] [animation-delay:-2.5s] sm:right-[2%]"
          icon={
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-hidden-soft text-muted-foreground">
              <EyeClosedIcon className="size-5" />
            </span>
          }
        >
          <Tint sealed className="font-semibold text-foreground">
            {copy.chipValue}
          </Tint>
        </DepthChip>
      </TiltScene>
    </section>
  );
}
