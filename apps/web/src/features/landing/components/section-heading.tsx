import { cn } from "cn";
import type { ReactNode } from "react";

interface SectionHeadingProps {
  id: string;
  children: ReactNode;
  className?: string;
}

export function SectionHeading({ id, children, className }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className={cn(
        "text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-5xl",
        className
      )}
    >
      {children}
    </h2>
  );
}
