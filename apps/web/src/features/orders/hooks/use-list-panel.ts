"use client";

import { usePreference } from "@/hooks/use-preference";

type PanelVisibility = "open" | "closed";

function isPanelVisibility(value: string | null): value is PanelVisibility {
  return value === "open" || value === "closed";
}

export function useListPanel(key: string) {
  const [visibility, setVisibility] = usePreference<PanelVisibility>(
    key,
    "closed",
    isPanelVisibility
  );
  const open = visibility === "open";
  return {
    open,
    toggle: () => setVisibility(open ? "closed" : "open"),
    show: () => setVisibility("open"),
  };
}
