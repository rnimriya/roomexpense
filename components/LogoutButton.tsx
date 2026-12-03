"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";

export function LogoutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-zinc-400 hover:text-red-400 text-sm font-semibold transition-colors cursor-pointer"
    >
      <LogOut className="h-4 w-4" /> Log out
    </button>
  );
}
