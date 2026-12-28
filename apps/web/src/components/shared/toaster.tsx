"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { Toaster as Sonner } from "sonner";
import { CheckCircleIcon, DangerCircleIcon, InfoCircleIcon } from "@/components/ui/icons";

type ToastKind = "success" | "info" | "error" | "loading";

const TILE: Record<ToastKind, string> = {
  success: "bg-success-soft text-success",
  info: "bg-accent-soft text-accent",
  error: "bg-danger-soft text-danger",
  loading: "bg-tint-soft text-tint",
};

const GLYPH: Record<Exclude<ToastKind, "loading">, ReactNode> = {
  success: <CheckCircleIcon className="size-[22px]" />,
  info: <InfoCircleIcon className="size-[22px]" />,
  error: <DangerCircleIcon className="size-[22px]" />,
};

function ToastGlyph({ kind }: { kind: ToastKind }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-9 items-center justify-center rounded-[12px]",
        TILE[kind]
      )}
    >
      {kind === "loading" ? (
        <svg viewBox="0 0 20 20" className="size-[18px] animate-spin-soft" aria-hidden>
          <circle
            cx="10"
            cy="10"
            r="7"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="2.2"
          />
          <path
            d="M10 3a7 7 0 0 1 7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <span className="animate-glyph-in">{GLYPH[kind]}</span>
      )}
    </span>
  );
}

export function Toaster() {
  return (
    <Sonner
      position="top-left"
      visibleToasts={3}
      gap={10}
      offset={{ top: 84, left: 20 }}
      mobileOffset={{ top: 80, left: 12, right: 12 }}
      icons={{
        success: <ToastGlyph kind="success" />,
        info: <ToastGlyph kind="info" />,
        error: <ToastGlyph kind="error" />,
        loading: <ToastGlyph kind="loading" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "tint-reveal relative flex w-[var(--width)] items-center gap-3 overflow-hidden rounded-[18px] border border-border bg-surface py-3 pr-4 pl-3 font-sans text-foreground shadow-float",
          icon: "size-9 shrink-0",
          content: "flex min-w-0 flex-1 flex-col gap-0.5",
          title: "text-[15px] leading-5 font-semibold",
          description: "text-sm leading-5 text-muted-foreground",
          actionButton:
            "ml-auto h-8 shrink-0 cursor-pointer rounded-full bg-accent-soft px-3 text-sm font-semibold text-accent transition-colors hover:bg-accent/15",
        },
      }}
    />
  );
}
