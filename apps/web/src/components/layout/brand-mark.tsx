const LENS = "M20 6A10 10 0 0 1 20 22A10 10 0 0 1 20 6Z";

export function BrandSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden>
      <circle cx="14" cy="14" r="10" fill="var(--brand-left)" />
      <circle cx="26" cy="14" r="10" fill="var(--brand-right)" />
      <path d={LENS} fill="var(--accent)" />
    </svg>
  );
}

function LensDot() {
  return (
    <svg
      viewBox="0 0 6 10"
      className="absolute top-[0.06em] left-1/2 h-[0.25em] w-[0.15em] -translate-x-1/2"
      aria-hidden
    >
      <path d="M3 0A6 6 0 0 1 3 10A6 6 0 0 1 3 0Z" fill="var(--accent)" />
    </svg>
  );
}

export function BrandWordmark({ lead, stem, rest }: { lead: string; stem: string; rest: string }) {
  return (
    <span aria-hidden className="font-heading font-semibold tracking-[-0.035em]">
      {lead}
      <span className="relative">
        {stem}
        <LensDot />
      </span>
      {rest}
    </span>
  );
}
