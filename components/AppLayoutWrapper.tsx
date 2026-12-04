"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/BottomNav";
import { LightSidebar } from "@/components/LightSidebar";

export function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Public landing page is full-width (website style)
  const isLandingPage = pathname === "/";

  if (isLandingPage) {
    return (
      <div className="w-full min-h-screen bg-[#0c0e0e] relative flex flex-col">
        <main className="flex-1 w-full">
          {children}
        </main>
      </div>
    );
  }

  // Dashboard gets the wide frame in light+lg; other app pages keep a
  // centered narrow column so form pages don't stretch.
  const isDashboard = pathname === "/dashboard";

  // App pages are centered in a mobile-framed wrapper. In light+lg the
  // shell becomes a row (sidebar + frame) via globals.css; dark theme
  // keeps this exact column layout (sidebar is CSS-hidden there).
  return (
    <div className="app-shell flex justify-center min-h-screen bg-black">
      <LightSidebar />
      <div
        className={`app-frame${isDashboard ? " app-frame-wide" : ""} w-full max-w-[480px] min-h-screen bg-[#0c0e0e] border-x border-zinc-900/50 shadow-2xl relative flex flex-col`}
      >
        <main className="flex-1">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
