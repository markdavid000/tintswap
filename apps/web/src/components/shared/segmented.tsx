import { cn } from "cn";
import type { ReactNode } from "react";

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode; disabled?: boolean }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const active = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );
  return (
    <div
      role="radiogroup"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      className={cn("relative grid rounded-full bg-surface-3 p-1", className)}
    >
      <span
        aria-hidden
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${active * 100}%)`,
        }}
        className="absolute inset-y-1 left-1 rounded-full bg-segment-thumb shadow-segment transition-transform duration-300 ease-(--ease-out-soft) motion-reduce:transition-none"
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            "relative inline-flex h-8 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
            value === option.value
              ? "text-foreground"
              : "text-foreground/55 enabled:hover:text-foreground"
          )}
        >
          {option.icon ?? option.value}
        </button>
      ))}
    </div>
  );
}
