"use client";

import { useEffect, useState } from "react";
import { getMessages } from "@/i18n";
import { THEME_STORAGE_KEY, applyTheme, resolveTheme, type ThemeName } from "@/lib/theme";

export function ThemeToggle() {
  const t = getMessages();
  const [theme, setTheme] = useState<ThemeName>("dark");

  useEffect(() => {
    const stored = resolveTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
    applyTheme(stored);
    setTheme(stored);
  }, []);

  function toggle() {
    const next: ThemeName = theme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The class still changes for this view when storage is blocked.
    }
    applyTheme(next);
    setTheme(next);
  }

  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? t.nav.themeToLight : t.nav.themeToDark}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-card text-ink hover:bg-paper-deep"
    >
      <SunIcon className="h-5 w-5 dark:hidden" />
      <MoonIcon className="hidden h-5 w-5 dark:block" />
    </button>
  );
}

function SunIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M19.2 4.8l-1.6 1.6M6.4 17.6l-1.6 1.6" />
      </g>
    </svg>
  );
}

function MoonIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        d="M15.2 2.6a8.6 8.6 0 1 0 6.2 13.4A7.2 7.2 0 0 1 15.2 2.6Z"
      />
    </svg>
  );
}
