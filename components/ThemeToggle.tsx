"use client";

import { useEffect, useState } from "react";
import { Contrast, Moon, Sun } from "lucide-react";

export type ThemeName = "dark" | "light" | "basic";
export const THEME_STORAGE_KEY = "rentify-theme";

export function applyTheme(theme: ThemeName) {
  const el = document.documentElement;
  el.dataset.theme = theme;
  el.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // storage unavailable — theme still applies for this session
  }
}

/** Dark/Light/Basic segmented toggle. Dark is the default theme. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeName>("dark");

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    setTheme(current === "light" || current === "basic" ? current : "dark");
  }, []);

  const pick = (t: ThemeName) => {
    setTheme(t);
    applyTheme(t);
  };

  return (
    <div className="flex bg-[#1e2021] border border-zinc-900 rounded-full p-1 gap-1" role="group" aria-label="Theme">
      <button
        type="button"
        onClick={() => pick("dark")}
        aria-pressed={theme === "dark"}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
          theme === "dark" ? "bg-[#82d0ad] text-zinc-950" : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        <Moon className="h-3.5 w-3.5" /> Dark
      </button>
      <button
        type="button"
        onClick={() => pick("light")}
        aria-pressed={theme === "light"}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
          theme === "light" ? "bg-[#82d0ad] text-zinc-950" : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        <Sun className="h-3.5 w-3.5" /> Light
      </button>
      <button
        type="button"
        onClick={() => pick("basic")}
        aria-pressed={theme === "basic"}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black cursor-pointer transition-colors ${
          theme === "basic" ? "bg-[#82d0ad] text-zinc-950" : "text-zinc-400 hover:text-zinc-200"
        }`}
      >
        <Contrast className="h-3.5 w-3.5" /> Basic
      </button>
    </div>
  );
}
