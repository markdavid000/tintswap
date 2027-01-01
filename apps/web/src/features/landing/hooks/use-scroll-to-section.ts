import type { MouseEvent } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function useScrollToSection(id: string) {
  return function scrollToSection(event: MouseEvent<HTMLAnchorElement>) {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia(REDUCED_MOTION).matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
}
