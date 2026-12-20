import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

/** Existing preference key, shared by the old dashboard toggle and the new controls. */
export const THEME_STORAGE_KEY = "ef-theme";
const THEME_EVENT = "auraboost:theme-change";

export function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** Apply the theme to the document and remember it for the next visit. */
export function applyTheme(theme: Theme, persist = true) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#111111" : "#B84800");
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode: the choice still applies for this page view.
    }
  }
  window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT, { detail: theme }));
}

/**
 * One theme state for every page. Components stay in step through a small
 * window event, and a storage listener keeps other open tabs in step too.
 */
export function useTheme() {
  // Start light on the server and during hydration, then read the document
  // class that the inline head script already set. This avoids mismatches.
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const syncFromDocument = () => {
      setThemeState(document.documentElement.classList.contains("dark") ? "dark" : "light");
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: Theme = event.newValue === "dark" ? "dark" : "light";
      applyTheme(next, false);
    };

    syncFromDocument();
    window.addEventListener(THEME_EVENT, syncFromDocument);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(THEME_EVENT, syncFromDocument);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  return { theme, setTheme, toggleTheme };
}
