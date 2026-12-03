import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in — Rentify",
  description: "Sign in to Rentify to split bills, track balances, and settle up with roommates.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0c0e0e]" />}>
      <LoginForm />
    </Suspense>
  );
}
