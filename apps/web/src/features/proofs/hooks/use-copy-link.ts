"use client";

import { useEffect, useRef, useState } from "react";
import { notify } from "@/lib/notify";
import { proofsCopy } from "../copy";

const COPIED_MS = 1_500;
const TOAST_ID = "proof-copy";

export function useCopyLink() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  async function copy(path: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    } catch (error) {
      console.error("Copying the proof link failed.", error);
      notify.error(proofsCopy.copyFailed, { id: TOAST_ID });
      return;
    }
    notify.success(proofsCopy.copied, { id: TOAST_ID });
    setCopied(path);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), COPIED_MS);
  }

  return { copied, copy: (path: string) => void copy(path) };
}
