"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";

export function LogoutButton({ variant = "icon" }: { variant?: "icon" | "nav" }) {
  if (variant === "nav") {
    return (
      <button
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="flex flex-col items-center gap-[3px] text-[10px] font-semibold text-[#aeb9c4] px-[10px] py-[6px] rounded-[12px] cursor-pointer"
      >
        <LogOut className="h-5 w-5" />
        Exit
      </button>
    );
  }

  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      aria-label="Log out"
      title="Log out"
      className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[#8b96a3] transition-colors hover:bg-[rgba(255,255,255,0.06)] hover:text-[#fb7185] cursor-pointer"
    >
      <LogOut className="h-4 w-4" />
    </button>
  );
}
