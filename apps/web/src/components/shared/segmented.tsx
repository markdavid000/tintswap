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
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex rounded-full border border-border p-1", className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          onClick={() => onChange(option.value)}
          className={cn(
            "inline-flex h-8 min-w-11 cursor-pointer items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors",
            value === option.value
              ? "bg-surface-3 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option.icon ?? option.value}
        </button>
      ))}
    </div>
  );
}
