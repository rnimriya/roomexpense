"use client";

import { Home, Receipt, Users, User, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();

  // Show only inside the signed-in app (hidden on auth pages, 404s, creation/invite flows)
  const appRoutes = ["/dashboard", "/activity", "/roommates", "/settle", "/profile", "/rent", "/grocery", "/reports", "/import"];
  const inApp = appRoutes.some((r) => pathname === r || pathname.startsWith(r + "/")) || /^\/expense\/(?!new$)[^/]+$/.test(pathname);
  if (!inApp) {
    return null;
  }

  const leftItems = [
    { href: "/dashboard", label: "Home", icon: Home },
    { href: "/activity", label: "Activity", icon: Receipt },
  ];
  const rightItems = [
    { href: "/roommates", label: "Roommates", icon: Users },
    { href: "/profile", label: "Profile", icon: User },
  ];

  const renderItem = (item: { href: string; label: string; icon: typeof Home }) => {
    const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className="flex flex-col items-center justify-center w-16 text-center transition-all group"
      >
        <Icon className={cn(
          "h-5 w-5 transition-colors",
          isActive ? "text-[#82d0ad]" : "text-zinc-500 group-hover:text-zinc-300"
        )} />
        <span className={cn(
          "text-[9px] font-bold uppercase tracking-wider mt-1",
          isActive ? "text-zinc-100" : "text-zinc-550"
        )}>
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[456px] bg-[#181a1b] backdrop-blur-md border border-zinc-900 shadow-2xl rounded-[24px] px-2 py-2 z-50 select-none">
      <div className="flex justify-around items-center h-14">
        {leftItems.map(renderItem)}

        {/* Center Add button (v0 pattern) */}
        <Link
          href="/expense/new"
          aria-label="Add expense"
          className="h-14 w-14 -translate-y-4 rounded-[20px] bg-[#82d0ad] text-zinc-950 shadow-[0_10px_24px_-6px_rgba(130,208,173,0.55)] border-4 border-[#0c0e0e] flex items-center justify-center active:scale-95 transition-transform shrink-0"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </Link>

        {rightItems.map(renderItem)}
      </div>
    </div>
  );
}
