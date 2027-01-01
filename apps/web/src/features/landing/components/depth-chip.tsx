import { cn } from "cn";
import type { ReactNode } from "react";

interface DepthChipProps {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  className?: string;
}

export function DepthChip({ icon, label, children, className }: DepthChipProps) {
  return (
    <div className={cn("absolute animate-float-soft", className)}>
      <div className="tilt-3d rounded-[22px] bg-surface px-4 py-3 shadow-depth sm:px-5 sm:py-4">
        <div className="flex depth-layer items-center gap-3">
          {icon}
          <span className="flex flex-col">
            <span className="text-sm text-muted-foreground">{label}</span>
            {children}
          </span>
        </div>
      </div>
    </div>
  );
}
