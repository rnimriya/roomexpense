"use client";

import { useId, useState } from "react";
import { Lock, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { changePasswordAction } from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

function PasswordField({
  label,
  value,
  onChange,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  const fieldId = useId();
  return (
    <div>
      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor={fieldId}>{label}</label>
      <div className="relative flex items-center">
        <Lock className="absolute left-4 h-4.5 w-4.5 text-zinc-500" />
        <Input id={fieldId}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={minLength}
          placeholder="••••••••"
          className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11 pr-11"
        />
        <button
          type="button"
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 p-1.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
        >
          {show ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
        </button>
      </div>
    </div>
  );
}

export function SecurityForm({ hasPassword = true }: { hasPassword?: boolean }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  if (!hasPassword) {
    return (
      <div className="bg-[#181a1b] border border-zinc-900 rounded-xl p-3">
        <p className="text-xs text-zinc-400 leading-relaxed">
          This account signs in with Google, so there is no password to change.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await changePasswordAction(currentPassword, newPassword);
      toast.success("Password updated. You stay signed in on this device.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not update password."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PasswordField label="Current Password" value={currentPassword} onChange={setCurrentPassword} />
      <PasswordField label="New Password" value={newPassword} onChange={setNewPassword} minLength={8} />
      <PasswordField label="Confirm New Password" value={confirmPassword} onChange={setConfirmPassword} minLength={8} />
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
