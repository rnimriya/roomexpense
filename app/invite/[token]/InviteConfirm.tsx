"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { joinApartmentWithTokenAction } from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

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
      const res = await joinApartmentWithTokenAction(token);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(alreadyMember ? "You are already in this apartment." : `Welcome to ${apartmentName}!`);
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not join this apartment."));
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
