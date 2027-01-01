import type { ReactNode } from "react";
import { InfoTip } from "@/components/shared/info-tip";

interface CardActionsProps {
  infoLabel: string;
  info: string;
  children: ReactNode;
}

export function CardActions({ infoLabel, info, children }: CardActionsProps) {
  return (
    <div className="flex items-center gap-1">
      <InfoTip label={infoLabel}>{info}</InfoTip>
      {children}
    </div>
  );
}
