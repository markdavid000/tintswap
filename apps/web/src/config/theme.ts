export type ThemeChoice = "auto" | "light" | "dark";

export const THEME_KEY = "tintswap-theme";
export const DEFAULT_THEME: ThemeChoice = "light";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export const themeBootScript = `(function(){var c=localStorage.getItem("${THEME_KEY}")||"${DEFAULT_THEME}";var d=c==="dark"||(c==="auto"&&matchMedia("${DARK_QUERY}").matches);document.documentElement.classList.toggle("dark",d)})()`;

export function isThemeChoice(value: string | null): value is ThemeChoice {
  return value === "auto" || value === "light" || value === "dark";
}

export { DARK_QUERY };
