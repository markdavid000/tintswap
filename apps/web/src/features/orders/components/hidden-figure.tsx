import type { ReactNode } from "react";
import { Tint } from "@/components/shared/tint";

interface HiddenFigureProps {
  label: string;
  value: ReactNode | null;
  full?: string | null;
}

export function HiddenFigure({ label, value, full }: HiddenFigureProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd title={full ?? undefined} className="truncate text-base font-semibold text-foreground">
        <Tint sealed={value === null}>{value}</Tint>
      </dd>
    </div>
  );
}
