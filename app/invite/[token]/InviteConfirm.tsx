"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { joinApartmentWithTokenAction } from "@/app/actions";

export function InviteConfirm({
  token,
  apartmentName,
  alreadyMember,
}: {
  token: string;
  apartmentName: string;
  alreadyMember: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    setLoading(true);
    try {
      await joinApartmentWithTokenAction(token);
      toast.success(alreadyMember ? "You are already in this apartment." : `Welcome to ${apartmentName}!`);
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      if (err.message?.includes("PAYWALL_BASIC_TRIGGERED")) {
        toast.error("This apartment is full on the Free plan. Ask an admin to upgrade.");
      } else if (err.message?.includes("PAYWALL_PRO_TRIGGERED")) {
        toast.error("This apartment is full on the Basic plan. Ask an admin to upgrade.");
      } else {
        toast.error(err.message || "Could not join this apartment.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleJoin}
      disabled={loading}
      className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl cursor-pointer flex items-center justify-center transition-all active:scale-98 disabled:opacity-50"
    >
      {loading ? "Joining..." : alreadyMember ? "Go to Dashboard" : `Join ${apartmentName}`}
    </button>
  );
}
