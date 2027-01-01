"use client";

import { useRef, useState } from "react";

const CLOSE_DELAY_MS = 120;

export function useHoverOpen() {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelClose() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function show() {
    cancelClose();
    setOpen(true);
  }

  function hideSoon() {
    cancelClose();
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  }

  return { open, setOpen, show, hideSoon };
}
