import { cn } from "cn";
import type { ReactNode } from "react";

interface CollapseProps {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}

export function Collapse({ open, id, className, children }: CollapseProps) {
  return (
    <div
      id={id}
      data-state={open ? "open" : "closed"}
      aria-hidden={!open}
      inert={!open}
      className="grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-300 ease-(--ease-out-soft) data-[state=open]:grid-rows-[1fr] data-[state=open]:opacity-100 motion-reduce:transition-none"
    >
      <div className={cn("min-h-0 overflow-hidden", className)}>{children}</div>
    </div>
  );
}
