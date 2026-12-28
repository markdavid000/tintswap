"use client";

import { cn } from "cn";
import { type ReactNode, useId } from "react";
import { Toaster as Sonner } from "sonner";
import { DangerCircleIcon, InfoCircleIcon, RefreshCircleIcon } from "@/components/ui/icons";

type ToastKind = "success" | "info" | "error" | "loading";

const COLOR: Record<ToastKind, string> = {
  success: "text-success",
  info: "text-foreground",
  error: "text-danger",
  loading: "text-foreground",
};

function SuccessGlyph() {
  const mask = useId();
  return (
    <svg viewBox="0 0 24 24" className="size-8" aria-hidden>
      <mask id={mask}>
        <rect className="glyph-draw" x="7" y="8" width="10" height="8" fill="white" />
      </mask>
      <circle cx="12" cy="12" r="10" fill="currentColor" className="icon-tone" />
      <path
        fill="currentColor"
        mask={`url(#${mask})`}
        d="M16.0303 8.96967C16.3232 9.26256 16.3232 9.73744 16.0303 10.0303L11.0303 15.0303C10.7374 15.3232 10.2626 15.3232 9.96967 15.0303L7.96967 13.0303C7.67678 12.7374 7.67678 12.2626 7.96967 11.9697C8.26256 11.6768 8.73744 11.6768 9.03033 11.9697L10.5 13.4393L12.7348 11.2045L14.9697 8.96967C15.2626 8.67678 15.7374 8.67678 16.0303 8.96967Z"
      />
    </svg>
  );
}

const GLYPH: Record<ToastKind, ReactNode> = {
  success: <SuccessGlyph />,
  info: <InfoCircleIcon className="glyph-drop size-8" />,
  error: <DangerCircleIcon className="glyph-shake size-8" />,
  loading: <RefreshCircleIcon className="size-8 animate-spin-soft" />,
};

function ToastGlyph({ kind }: { kind: ToastKind }) {
  return (
    <span className={cn("inline-flex size-8 toast-glyph items-center justify-center", COLOR[kind])}>
      {GLYPH[kind]}
    </span>
  );
}

export function Toaster() {
  return (
    <Sonner
      position="top-right"
      visibleToasts={3}
      gap={10}
      offset={{ top: 84, right: 20 }}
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
          icon: "size-8 shrink-0",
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
