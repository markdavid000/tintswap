"use client";

import { useEffect } from "react";
import {
  DARK_QUERY,
  DEFAULT_THEME,
  THEME_KEY,
  type ThemeChoice,
  isThemeChoice,
} from "@/config/theme";
import { usePreference } from "./use-preference";

function applyChoice(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "auto" && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function useTheme() {
  const [theme, store] = usePreference(THEME_KEY, DEFAULT_THEME, isThemeChoice);

  useEffect(() => {
    if (theme !== "auto") return;
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => applyChoice("auto");
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [theme]);

  function setTheme(next: ThemeChoice) {
    store(next);
    applyChoice(next);
  }

  return { theme, setTheme };
}
