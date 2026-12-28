function BrandCoin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <filter id="brand-focus" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.2" />
      </filter>
      <g className="transition-transform duration-500 ease-(--ease-out-soft) group-hover:-translate-x-[4px]">
        <circle
          cx="30"
          cy="24"
          r="13"
          fill="var(--accent)"
          opacity="0.5"
          filter="url(#brand-focus)"
        />
      </g>
      <circle cx="19" cy="24" r="13" fill="var(--accent)" />
    </svg>
  );
}

export function BrandWordmark({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex items-center gap-[0.18em] font-heading font-bold tracking-[-0.045em] text-foreground"
    >
      <BrandCoin className="-my-2 size-[1.65em]" />
      {name}
    </span>
  );
}
