export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <rect x="3" y="3" width="26" height="26" rx="9" fill="var(--accent)" />
      <path
        d="M3 17c6-5 14-8 26-9v12a9 9 0 0 1-9 9h-8a9 9 0 0 1-9-9v-3Z"
        fill="var(--tint)"
        opacity="0.55"
      />
      <path d="M9 10h14" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 10v13" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
