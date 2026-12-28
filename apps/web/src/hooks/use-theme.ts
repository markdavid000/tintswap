"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  DARK_QUERY,
  DEFAULT_THEME,
  THEME_KEY,
  type ThemeChoice,
  isThemeChoice,
} from "@/config/theme";

const CHANGE_EVENT = "tintswap-theme-change";

function readChoice(): ThemeChoice {
  const stored = window.localStorage.getItem(THEME_KEY);
  return isThemeChoice(stored) ? stored : DEFAULT_THEME;
}

function applyChoice(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "auto" && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useTheme() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => DEFAULT_THEME);

  useEffect(() => {
    if (choice !== "auto") return;
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => applyChoice("auto");
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [choice]);

  function setTheme(next: ThemeChoice) {
    window.localStorage.setItem(THEME_KEY, next);
    applyChoice(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return { theme: choice, setTheme };
}
