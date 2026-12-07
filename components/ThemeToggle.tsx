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

const OPTIONS: {
  name: ThemeName;
  label: string;
  bg: string;
  border: string;
  icon: typeof Moon;
  iconColor: string;
}[] = [
  { name: "dark", label: "Dark theme", bg: "#0c0e0e", border: "1px solid rgba(140,140,140,0.45)", icon: Moon, iconColor: "#82d0ad" },
  { name: "light", label: "Light theme", bg: "#43FFDC", border: "1px solid rgba(140,140,140,0.35)", icon: Sun, iconColor: "#04202B" },
  { name: "basic", label: "Basic theme", bg: "#FFFFFF", border: "2px solid #9CA3AF", icon: Contrast, iconColor: "#000000" },
];

// Selected ring: 2px offset in the card colour + 2px ring in the theme accent.
const RING: Record<ThemeName, { offset: string; ring: string }> = {
  dark: { offset: "#181a1b", ring: "#82d0ad" },
  light: { offset: "#13202C", ring: "#43FFDC" },
  basic: { offset: "#FFFFFF", ring: "#000000" },
};

/** Icon-circle theme picker (Dark/Light/Basic) — no visible text. Dark is the default. */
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
    <div className="flex items-center gap-2.5" role="group" aria-label="Theme">
      {OPTIONS.map((o) => {
        const Icon = o.icon;
        const selected = theme === o.name;
        return (
          <button
            key={o.name}
            type="button"
            onClick={() => pick(o.name)}
            aria-label={o.label}
            aria-pressed={selected}
            className="h-[32px] w-[32px] shrink-0 cursor-pointer rounded-full p-0 flex items-center justify-center"
            style={{
              backgroundColor: o.bg,
              border: o.border,
              boxShadow: selected
                ? `0 0 0 2px ${RING[theme].offset}, 0 0 0 4px ${RING[theme].ring}`
                : undefined,
            }}
          >
            <Icon className="h-[16px] w-[16px]" color={o.iconColor} strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}
