interface BrandWordmarkProps {
  tinted: string;
  open: string;
}

export function BrandWordmark({ tinted, open }: BrandWordmarkProps) {
  return (
    <span
      aria-hidden
      className="inline-flex items-center font-heading font-bold tracking-[-0.045em]"
    >
      <span className="relative isolate overflow-hidden rounded-[0.32em] bg-linear-to-br from-accent-bright to-accent px-[0.26em] pt-[0.05em] pb-[0.1em] text-white shadow-glass">
        <span className="absolute inset-y-0 -left-1/2 -z-10 w-1/3 -skew-x-12 bg-white/18 transition-transform duration-700 ease-(--ease-out-soft) group-hover:translate-x-[420%]" />
        {tinted}
      </span>
      <span className="pl-[0.07em] text-foreground">{open}</span>
    </span>
  );
}
