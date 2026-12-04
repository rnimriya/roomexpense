"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Download, FileSpreadsheet, LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAccountAction } from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

export function ProfileDataActions() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteAccountAction();
      toast.success("Your account has been deleted.");
      await signOut({ callbackUrl: "/login" });
      router.push("/login");
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not delete account."));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <a
          href="/api/account/export?format=json"
          download
          className="flex-1 h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs"
        >
          <Download className="h-4 w-4 text-[#82d0ad]" /> Export my data (JSON)
        </a>
        <a
          href="/api/account/export?format=csv"
          download
          className="flex-1 h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs"
        >
          <FileSpreadsheet className="h-4 w-4 text-[#82d0ad]" /> My expenses (CSV)
        </a>
      </div>

      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="w-full h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs cursor-pointer"
      >
        <LogOut className="h-4 w-4 text-[#82d0ad]" /> Sign out
      </button>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full h-11 bg-zinc-900 border border-red-500/30 hover:border-red-500/60 text-red-400 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs cursor-pointer"
        >
          <Trash2 className="h-4 w-4" /> Delete my account
        </button>
      ) : (
        <div className="bg-red-500/5 border border-red-500/30 rounded-xl p-3 space-y-3">
          <p className="text-[11px] text-zinc-300 leading-relaxed">
            This removes you from all apartments and wipes your name, email, password and payment
            handles. Shared expense history stays for your roommates under &quot;Former
            roommate&quot;. This cannot be undone.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="flex-1 h-11 bg-red-500 text-white font-black rounded-xl text-xs cursor-pointer disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Yes, delete my account"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="flex-1 h-11 bg-zinc-900 border border-zinc-850 text-zinc-300 font-bold rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
