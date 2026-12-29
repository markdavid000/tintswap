import { cn } from "cn";
import type { ReactNode } from "react";
import { avatarSeed } from "@/lib/avatar";

const SHAPES: readonly ReactNode[] = [
  <g key="flower">
    <circle cx="20" cy="12.5" r="6.5" />
    <circle cx="27.5" cy="20" r="6.5" />
    <circle cx="20" cy="27.5" r="6.5" />
    <circle cx="12.5" cy="20" r="6.5" />
  </g>,
  <path
    key="spark"
    d="M20 6c1.6 9 5 12.4 14 14-9 1.6-12.4 5-14 14-1.6-9-5-12.4-14-14 9-1.6 12.4-5 14-14Z"
  />,
  <g key="leaves">
    <path d="M9 18c0-5.5 4.5-9 11-9s11 3.5 11 9H9Z" />
    <path d="M9 22h22c0 5.5-4.5 9-11 9s-11-3.5-11-9Z" />
  </g>,
  <rect key="gem" x="10.5" y="10.5" width="19" height="19" rx="5" transform="rotate(45 20 20)" />,
  <g key="clover">
    <circle cx="20" cy="13" r="6.5" />
    <circle cx="13.5" cy="24.5" r="6.5" />
    <circle cx="26.5" cy="24.5" r="6.5" />
  </g>,
  <g key="sun">
    <circle cx="20" cy="20" r="7" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
      <circle key={angle} cx="20" cy="7.5" r="2.4" transform={`rotate(${angle} 20 20)`} />
    ))}
  </g>,
  <path key="window" d="M10 32V20a10 10 0 0 1 20 0v12a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2Z" />,
  <g key="drops">
    <path d="M14 8c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" />
    <path d="M26 15c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" />
  </g>,
];

const COLORS = [
  "text-avatar-1 bg-avatar-1/18",
  "text-avatar-2 bg-avatar-2/18",
  "text-avatar-3 bg-avatar-3/18",
  "text-avatar-4 bg-avatar-4/18",
  "text-avatar-5 bg-avatar-5/18",
  "text-avatar-6 bg-avatar-6/18",
  "text-avatar-7 bg-avatar-7/18",
  "text-avatar-8 bg-avatar-8/18",
];

export function AddressAvatar({ address, className }: { address: string; className?: string }) {
  const seed = avatarSeed(address);
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        COLORS[seed.color],
        className
      )}
    >
      <svg viewBox="0 0 40 40" className="size-[72%]" fill="currentColor">
        {SHAPES[seed.shape]}
      </svg>
      <span className="absolute inset-0 rounded-full bg-linear-to-b from-white/35 to-transparent to-55% mix-blend-soft-light" />
    </span>
  );
}
