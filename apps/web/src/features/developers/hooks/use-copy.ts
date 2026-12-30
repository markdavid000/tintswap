"use client";

import { useEffect, useRef, useState } from "react";
import { notify } from "@/lib/notify";
import { developersCopy } from "../copy";

const COPIED_MS = 1_500;

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  async function copy(id: string, text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      notify.error(developersCopy.copyFailed, { id: "developers-copy" });
      return;
    }
    notify.success(done, { id: "developers-copy" });
    setCopied(id);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS);
  }

  return { copied, copy };
}
