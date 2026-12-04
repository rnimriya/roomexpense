"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { resetPasswordAction } from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await resetPasswordAction(email, token, password);
      toast.success("Password reset. Sign in with your new password.");
      router.push("/login");
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not reset password."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto w-full bg-[#181a1b] border border-zinc-900 rounded-[24px] p-6.5 my-auto shadow-2xl">
      <div className="text-center mb-6">
        <h1 className="text-xl font-black text-white mb-2">Set a New Password</h1>
        <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs mx-auto">
          Choose a password of at least 8 characters for {email || "your account"}.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="new-password">New Password</label>
          <div className="relative flex items-center">
            <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
            <Input id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={8}
              className="h-13 bg-[#1e2021] border-zinc-900 rounded-xl focus-visible:ring-zinc-700 text-sm pl-11"
            />
          </div>
        </div>
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="confirm-password">Confirm Password</label>
          <div className="relative flex items-center">
            <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
            <Input id="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              required
              minLength={8}
              className="h-13 bg-[#1e2021] border-zinc-900 rounded-xl focus-visible:ring-zinc-700 text-sm pl-11"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading || !password || !confirm || !token}
          className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl mt-6 cursor-pointer flex items-center justify-center transition-all active:scale-98 disabled:opacity-50"
        >
          {loading ? "Saving..." : "Reset Password"}
        </button>
        <div className="text-center">
          <Link href="/login" className="text-[11px] font-bold text-zinc-400 hover:text-zinc-200">
            Back to sign in
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col min-h-dvh bg-[#0c0e0e] text-zinc-50 relative overflow-hidden px-3 sm:px-6 pb-8 pt-10 justify-between">
      <div className="text-center pt-4">
        <span className="text-xl font-black tracking-[0.25em] text-[#82d0ad] uppercase">RENTIFY</span>
        <div className="h-0.5 w-10 bg-[#82d0ad] mx-auto mt-1.5 rounded-full" />
      </div>
      <Suspense fallback={<p className="text-center text-zinc-500 text-xs">Loading...</p>}>
        <ResetPasswordForm />
      </Suspense>
      <div className="text-center text-[8px] font-bold tracking-[0.18em] text-zinc-600 max-w-xs mx-auto leading-relaxed pt-4">
        © 2026 RENTIFY. SPLIT BILLS, NOT FRIENDSHIPS.
      </div>
    </div>
  );
}
