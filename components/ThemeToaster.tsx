"use client";

import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";

/** Sonner toaster that follows the app theme (data-theme on <html>). */
export function ThemeToaster() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  return <Toaster theme={theme} />;
}
