"use client";

import { useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { requestPasswordResetAction } from "@/app/actions";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || loading) return;
    setLoading(true);
    try {
      await requestPasswordResetAction(email);
      setSent(true);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-dvh bg-[#0c0e0e] text-zinc-50 relative overflow-hidden px-3 sm:px-6 pb-8 pt-10 justify-between">
      <div className="text-center pt-4">
        <span className="text-xl font-black tracking-[0.25em] text-[#82d0ad] uppercase">RENTIFY</span>
        <div className="h-0.5 w-10 bg-[#82d0ad] mx-auto mt-1.5 rounded-full" />
      </div>

      <div className="max-w-sm mx-auto w-full bg-[#181a1b] border border-zinc-900 rounded-[24px] p-6.5 my-auto shadow-2xl">
        <div className="text-center mb-6">
          <h1 className="text-xl font-black text-white mb-2">Forgot Password</h1>
          <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs mx-auto">
            Enter your account email and we will send you a link to reset your password.
          </p>
        </div>

        {sent ? (
          <div className="text-center space-y-4">
            <p className="text-xs text-zinc-300 leading-relaxed">
              If an account exists for that email, a reset link is on its way. The link expires in 1 hour.
            </p>
            <Link href="/login" className="text-[11px] font-bold text-[#82d0ad] hover:underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="email-address">Email Address</label>
              <div className="relative flex items-center">
                <Mail className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
                <Input id="email-address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                  className="h-13 bg-[#1e2021] border-zinc-900 rounded-xl focus-visible:ring-zinc-700 text-sm pl-11"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || !email}
              className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl mt-6 cursor-pointer flex items-center justify-center transition-all active:scale-98 disabled:opacity-50"
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
            <div className="text-center">
              <Link href="/login" className="text-[11px] font-bold text-zinc-400 hover:text-zinc-200">
                Back to sign in
              </Link>
            </div>
          </form>
        )}
      </div>

      <div className="text-center text-[8px] font-bold tracking-[0.18em] text-zinc-600 max-w-xs mx-auto leading-relaxed pt-4">
        © 2026 RENTIFY. SPLIT BILLS, NOT FRIENDSHIPS.
      </div>
    </div>
  );
}
