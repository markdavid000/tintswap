import { cn } from "cn";
import Link from "next/link";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { landingCopy } from "../copy";
import { LandingImage } from "./landing-image";
import { SectionHeading } from "./section-heading";

const copy = landingCopy.features;

type Href = (typeof copy.items)[number]["href"];

interface Tile {
  name: string;
  tone: string;
  layout: string;
  media: string;
}

const TILES: Record<Href, Tile> = {
  "/shield": {
    name: "shield",
    tone: "bg-pastel-mint",
    layout: "sm:col-span-2 lg:row-span-2",
    media: "aspect-[4/3] lg:aspect-auto lg:flex-1",
  },
  "/send": {
    name: "send",
    tone: "bg-pastel-peach",
    layout: "sm:col-span-2",
    media: "aspect-[16/9]",
  },
  "/limit": { name: "limit", tone: "bg-pastel-sky", layout: "", media: "aspect-[4/3]" },
  "/scheduled": {
    name: "scheduled",
    tone: "bg-pastel-butter",
    layout: "",
    media: "aspect-[4/3]",
  },
  "/proofs": {
    name: "proofs",
    tone: "bg-pastel-mint",
    layout: "sm:col-span-2",
    media: "aspect-[16/9]",
  },
  "/sharing": {
    name: "sharing",
    tone: "bg-pastel-rose",
    layout: "sm:col-span-2",
    media: "aspect-[16/9]",
  },
};

export function FeatureBento() {
  return (
    <section aria-labelledby="features-heading" className="flex flex-col gap-10 sm:gap-14">
      <SectionHeading id="features-heading" className="max-w-2xl reveal">
        {copy.title}
      </SectionHeading>
      <ul data-bento className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {copy.items.map((item) => {
          const tile = TILES[item.href];
          return (
            <li key={item.href} className={cn("flex reveal", tile.layout)}>
              <Link
                href={item.href}
                className={cn(
                  "group flex w-full flex-col gap-3 rounded-[28px] p-3.5 transition duration-500 ease-(--ease-out-soft) outline-none hover:-translate-y-1.5 hover:shadow-float focus-visible:ring-4 focus-visible:ring-accent/25 motion-reduce:hover:translate-y-0",
                  tile.tone
                )}
              >
                <span className={cn("relative block", tile.media)}>
                  <span className="absolute inset-0 feather mix-blend-multiply dark:mix-blend-screen">
                    <LandingImage
                      name={tile.name}
                      alt={item.image}
                      sizes="(min-width: 1024px) 640px, (min-width: 640px) 50vw, 100vw"
                      className="transition duration-700 ease-(--ease-out-soft) group-hover:scale-[1.06]"
                    />
                  </span>
                  <span className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-tile backdrop-blur-md transition duration-300 ease-(--ease-out-soft) group-hover:bg-accent group-hover:text-accent-foreground">
                    <ArrowRightUpIcon className="size-5 rotate-45 transition duration-300 ease-(--ease-out-soft) group-hover:rotate-0" />
                  </span>
                </span>
                <span className="flex flex-col gap-1 px-3 pt-1 pb-3">
                  <span className="font-heading text-xl font-semibold whitespace-nowrap text-foreground xl:text-2xl">
                    {item.title}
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
