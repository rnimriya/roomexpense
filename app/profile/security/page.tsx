import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SecurityForm } from "./SecurityForm";

export default async function SecuritySettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      <div className="pt-8 pb-4 px-6 flex items-center gap-4 border-b border-zinc-900 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 -ml-2 rounded-full hover:bg-zinc-900 transition-colors">
          <ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide text-left">Privacy & Security</span>
      </div>

      <div className="px-6 py-6 space-y-6 text-left">
        <div className="space-y-4">
          <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">password security</p>
          <SecurityForm />
          <p className="text-[8px] text-zinc-600">
            Sessions are signed tokens that expire after 7 days. Changing your password does not sign out other devices.
          </p>
        </div>
      </div>
    </div>
  );
}
