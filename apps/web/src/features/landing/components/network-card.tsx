import { cn } from "cn";
import type { ReactNode } from "react";

interface NetworkCardProps {
  tone: "zama" | "bnb";
  name: string;
  line: string;
  mark: ReactNode;
  logo: ReactNode;
}

const GLOW = {
  zama: "bg-zama",
  bnb: "bg-bnb",
};

export function NetworkCard({ tone, name, line, mark, logo }: NetworkCardProps) {
  return (
    <article
      data-tone={tone}
      aria-label={name}
      className="group relative isolate z-10 flex flex-col items-start gap-8 overflow-hidden rounded-[32px] bg-surface-2 p-8 text-left transition duration-500 ease-(--ease-out-soft) hover:-translate-y-2 hover:shadow-float motion-reduce:hover:translate-y-0 sm:p-10"
    >
      <span
        aria-hidden
        className={cn(
          "absolute -top-24 -right-24 -z-10 size-64 rounded-full opacity-0 blur-3xl transition-opacity duration-700 group-hover:opacity-25",
          GLOW[tone]
        )}
      />
      <span className="transition-transform duration-500 ease-(--ease-out-soft) group-hover:scale-110 group-hover:-rotate-6 motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0">
        {mark}
      </span>
      <span className="flex min-h-9 items-center">{logo}</span>
      <p className="max-w-sm text-lg text-muted-foreground sm:text-xl">{line}</p>
    </article>
  );
}
