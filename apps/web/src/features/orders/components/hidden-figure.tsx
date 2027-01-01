import type { ReactNode } from "react";
import { Tint } from "@/components/shared/tint";

interface HiddenFigureProps {
  label: string;
  value: ReactNode | null;
}

export function HiddenFigure({ label, value }: HiddenFigureProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold text-foreground">
        <Tint sealed={value === null}>{value}</Tint>
      </dd>
    </div>
  );
}
