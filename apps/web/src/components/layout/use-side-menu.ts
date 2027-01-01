"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

export function useSideMenu() {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn !== null && openedOn === pathname;

  function setOpen(next: boolean) {
    setOpenedOn(next ? pathname : null);
  }

  return { open, setOpen, close: () => setOpen(false), pathname };
}
