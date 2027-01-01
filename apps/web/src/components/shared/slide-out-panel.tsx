import { cn } from "cn";
import type { ReactNode } from "react";
import { ListIcon } from "@/components/ui/icons";

interface SlideOutLayoutProps {
  open: boolean;
  panel: ReactNode;
  children: ReactNode;
}

export function SlideOutLayout({ open, panel, children }: SlideOutLayoutProps) {
  return (
    <div
      data-panel={open ? "open" : "closed"}
      className="group/panel relative mx-auto w-full max-w-[520px] transition-transform duration-500 ease-(--ease-out-soft) motion-reduce:transition-none xl:data-[panel=open]:-translate-x-[292px]"
    >
      <div className="relative z-10">{children}</div>
      <div
        inert={!open}
        className="mt-6 hidden group-data-[panel=open]/panel:block motion-reduce:animate-none motion-reduce:transition-none max-xl:group-data-[panel=open]/panel:animate-enter-up xl:absolute xl:top-12 xl:left-[calc(100%+24px)] xl:z-0 xl:mt-0 xl:block xl:w-[560px] xl:-translate-x-[320px] xl:opacity-0 xl:transition-[translate,opacity] xl:duration-[500ms,250ms] xl:ease-(--ease-out-soft) xl:group-data-[panel=open]/panel:translate-x-0 xl:group-data-[panel=open]/panel:opacity-100 xl:group-data-[panel=open]/panel:duration-[500ms,400ms]"
      >
        {panel}
      </div>
    </div>
  );
}

interface PanelToggleProps {
  open: boolean;
  label: string;
  name: string;
  count: number;
  onToggle: () => void;
}

export function PanelToggle({ open, label, name, count, onToggle }: PanelToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={name}
      onClick={onToggle}
      className={cn(
        "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-base font-semibold transition-colors outline-none select-none focus-visible:ring-4 focus-visible:ring-accent/25",
        open
          ? "bg-surface-2 text-foreground"
          : "text-muted-foreground hover:bg-surface-2 hover:text-foreground"
      )}
    >
      <ListIcon className="icon-tinted" />
      <span>{label}</span>
      {count > 0 && (
        <span
          aria-hidden
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-sm font-semibold text-accent-foreground tabular-nums"
        >
          {count}
        </span>
      )}
    </button>
  );
}
