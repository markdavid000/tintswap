import type { ReactNode } from "react";
import { landingCopy } from "../copy";

export function HomeHero({ trade }: { trade: ReactNode }) {
  return (
    <main className="flex min-h-[calc(100dvh-72px)] flex-col items-center px-4 pt-10 pb-16 sm:pt-16">
      <h1 className="max-w-3xl text-center text-5xl font-semibold sm:text-7xl">
        {landingCopy.headline}
      </h1>
      <div className="mt-10 w-full">{trade}</div>
      <p className="mt-8 max-w-xl text-center text-lg text-muted-foreground">
        {landingCopy.summary}
      </p>
      <p className="mt-auto pt-12 text-center text-sm text-faint-foreground">
        {landingCopy.notice}
      </p>
    </main>
  );
}
