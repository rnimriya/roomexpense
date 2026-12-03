"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { changePasswordAction } from "@/app/actions";

export function SecurityForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await changePasswordAction(currentPassword, newPassword);
      toast.success("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(err.message || "Could not update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Current Password</label>
        <div className="relative flex items-center">
          <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            placeholder="••••••••"
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">New Password</label>
        <div className="relative flex items-center">
          <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            placeholder="••••••••"
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Confirm New Password</label>
        <div className="relative flex items-center">
          <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            placeholder="••••••••"
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl cursor-pointer disabled:opacity-50"
      >
        {loading ? "Updating..." : "Update Password"}
      </button>
    </form>
  );
}
