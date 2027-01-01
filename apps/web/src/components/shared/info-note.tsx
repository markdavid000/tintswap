import { cn } from "cn";
import type { ReactNode } from "react";
import { InfoCircleIcon } from "@/components/ui/icons";

interface InfoNoteProps {
  children: ReactNode;
  role?: "status" | "note";
  className?: string;
}

export function InfoNote({ children, role = "note", className }: InfoNoteProps) {
  return (
    <p
      role={role}
      className={cn(
        "flex items-start gap-2.5 rounded-[18px] bg-surface-2 px-4 py-3 text-[15px] leading-snug text-muted-foreground sm:text-base",
        className
      )}
    >
      <InfoCircleIcon className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
