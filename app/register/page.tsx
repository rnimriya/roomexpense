import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Create account — Rentify",
  description: "Create a Rentify account to split bills, track balances, and settle up with roommates.",
  alternates: { canonical: "/register" },
};

export default async function RegisterPage() {
  const session = await getServerSession(authOptions);
  if (session?.user) redirect("/dashboard");

  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#0c0e0e]" />}>
      <RegisterForm />
    </Suspense>
  );
}
