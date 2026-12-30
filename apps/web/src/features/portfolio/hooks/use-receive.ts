"use client";

import { useState } from "react";
import { notify } from "@/lib/notify";
import { portfolioCopy } from "../copy";

export function useReceive(address: string | null) {
  const [open, setOpen] = useState(false);

  async function copyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      notify.error(portfolioCopy.receive.copyFailed, { id: "address-copied" });
      return;
    }
    notify.success(portfolioCopy.receive.copied, { id: "address-copied" });
  }

  return { open, setOpen, copyAddress };
}
