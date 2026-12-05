"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Mail, Lock, Eye, EyeOff, User } from "lucide-react";
import Link from "next/link";
import { InstallAppButton } from "@/components/InstallAppButton";
import { registerAction } from "@/app/actions";

const MIN_PASSWORD_LENGTH = 8;

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authError = searchParams.get("error");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const reg = await registerAction(name, email, password);
      if (!reg.ok) {
        setLoading(false);
        setError(reg.error);
        return;
      }
      if ("verificationSent" in reg && reg.verificationSent) {
        // Phantom claim: activation link emailed; no password was set,
        // so do not attempt sign-in.
        setLoading(false);
        toast.success("Check your email to activate your account.");
        setError(
          "This email was added by a roommate. We've emailed you a link to set your password — open it, then sign in."
        );
        return;
      }
    } catch {
      setLoading(false);
      setError("Something went wrong. Please try again.");
      return;
    }

    const res = await signIn("credentials", {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
    });
    setLoading(false);

    if (res?.error) {
      setError("Account created. Please sign in.");
      router.push("/login");
    } else {
      toast.success("Welcome to Rentify!");
      router.push("/dashboard");
      router.refresh();
    }
  };

  return (
    <div className="flex flex-col min-h-dvh bg-[#0c0e0e] text-zinc-50 relative overflow-hidden px-3 sm:px-6 pb-8 pt-10 justify-between">
      {/* Brand Logo */}
      <div className="text-center pt-4">
        <img src="/logo.webp" alt="Rentify" className="h-10 w-auto mx-auto" />
      </div>

      <div className="max-w-sm mx-auto w-full my-auto">
        {/* Headline */}
        <div className="text-center mb-6">
          <h1 className="text-xl font-black text-white mb-2">
            Create your account
          </h1>
          <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs mx-auto">
            Split bills, track room expenses, and settle debts with roommates with confidence.
          </p>
        </div>

        {/* Register form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="full-name">Full Name</label>
            <div className="relative flex items-center">
              <User className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
              <Input id="full-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                required
                className="h-13 bg-transparent dark:bg-transparent border-x-0 border-t-0 border-b border-zinc-900 rounded-none focus-visible:ring-0 focus-visible:border-[#82d0ad]/50 text-sm pl-11"
              />
            </div>
          </div>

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
                className="h-13 bg-transparent dark:bg-transparent border-x-0 border-t-0 border-b border-zinc-900 rounded-none focus-visible:ring-0 focus-visible:border-[#82d0ad]/50 text-sm pl-11"
              />
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="password">Password</label>
            <div className="relative flex items-center">
              <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
              <Input id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="h-13 bg-transparent dark:bg-transparent border-x-0 border-t-0 border-b border-zinc-900 rounded-none focus-visible:ring-0 focus-visible:border-[#82d0ad]/50 text-sm pl-11 pr-11"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 p-1 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="confirm-password">Confirm Password</label>
            <div className="relative flex items-center">
              <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
              <Input id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="h-13 bg-transparent dark:bg-transparent border-x-0 border-t-0 border-b border-zinc-900 rounded-none focus-visible:ring-0 focus-visible:border-[#82d0ad]/50 text-sm pl-11 pr-11"
              />
              <button
                type="button"
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-3.5 p-1 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-center text-[11px] font-semibold text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !name || !email || !password || !confirmPassword}
            className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl mt-6 cursor-pointer flex items-center justify-center transition-all active:scale-98 disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <div className="relative flex py-4 items-center">
          <div className="flex-grow border-t border-zinc-900"></div>
          <span className="flex-shrink mx-3.5 text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">OR</span>
          <div className="flex-grow border-t border-zinc-900"></div>
        </div>

        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
          className="w-full h-13 bg-[#242627] hover:bg-[#2c2f30] border border-zinc-900 rounded-xl flex items-center justify-center gap-2.5 cursor-pointer transition-all text-sm font-bold text-zinc-100"
        >
          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.61 14.98 1 12 1 7.35 1 3.37 3.67 1.39 7.56l3.89 3.02c.92-2.77 3.51-4.54 6.72-4.54z"/>
            <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.42 3.57v2.97h3.89c2.28-2.1 3.56-5.19 3.56-8.69z"/>
            <path fill="#FBBC05" d="M5.28 10.58c-.24-.72-.37-1.48-.37-2.28s.13-1.56.37-2.28L1.39 3.02C.5 4.8.01 6.82.01 8.9c0 2.08.49 4.1 1.38 5.88l3.89-3.2z"/>
            <path fill="#34A853" d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.89-2.97c-1.09.73-2.48 1.16-4.07 1.16-3.21 0-5.8-1.77-6.72-4.54l-3.89 3.02C3.37 20.33 7.35 23 12 23z"/>
          </svg>
          Continue with Google
        </button>

        {authError && (
          <p className="mt-4 text-center text-[11px] font-semibold text-red-400">
            Sign-in failed ({authError}). Please try again.
          </p>
        )}

        <div className="mt-5 text-center">
          <Link
            href="/login"
            className="text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors font-bold"
          >
            Already have an account? Sign in
          </Link>
        </div>
      </div>

      <InstallAppButton />

      {/* Footer Legal */}
      <div className="text-center text-[8px] font-bold tracking-[0.18em] text-zinc-600 max-w-xs mx-auto leading-relaxed pt-4">
        © 2026 RENTIFY. SPLIT BILLS, NOT FRIENDSHIPS.
      </div>
    </div>
  );
}
