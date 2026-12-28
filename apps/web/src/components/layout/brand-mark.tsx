function BrandTile({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <clipPath id="brand-tile">
        <rect width="40" height="40" rx="11" />
      </clipPath>
      <g clipPath="url(#brand-tile)">
        <rect width="40" height="40" fill="var(--accent)" />
        <rect width="40" height="20" fill="white" opacity="0.1" />
        <rect x="9" y="9.5" width="22" height="6" rx="3" fill="white" />
        <rect x="17" y="9.5" width="6" height="21.5" rx="3" fill="white" />
        <g className="transition-transform duration-500 ease-(--ease-out-soft) group-hover:-translate-y-[5px]">
          <rect y="24" width="40" height="22" fill="var(--tint)" opacity="0.34" />
          <rect y="24" width="40" height="0.9" fill="white" opacity="0.45" />
        </g>
      </g>
    </svg>
  );
}

export function BrandWordmark({ rest }: { rest: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex items-center font-heading font-bold tracking-[-0.045em]"
    >
      <BrandTile className="mr-[0.04em] size-[1.08em] translate-y-[0.02em] drop-shadow-(--brand-drop)" />
      <span className="text-foreground">{rest}</span>
    </span>
  );
}
