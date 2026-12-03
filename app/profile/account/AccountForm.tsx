"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Mail, Phone, DollarSign } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { updateProfileAction, updateApartmentSettingsAction } from "@/app/actions";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AED", "AUD", "CAD", "SGD"];

export function AccountForm({
  initialName,
  initialPhone,
  email,
  apartmentId,
  initialCurrency,
  isAdmin,
}: {
  initialName: string;
  initialPhone: string;
  email: string;
  apartmentId: string | null;
  initialCurrency: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [currency, setCurrency] = useState(initialCurrency);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfileAction({ name, phone });
      if (apartmentId && isAdmin && currency !== initialCurrency) {
        await updateApartmentSettingsAction({ currency });
      }
      toast.success("Account updated.");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Could not update account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Full Name</label>
        <div className="relative flex items-center">
          <User className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Phone (optional)</label>
        <div className="relative flex items-center">
          <Phone className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 ..."
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-200 pl-11"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Email Address</label>
        <div className="relative flex items-center">
          <Mail className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <Input
            value={email}
            disabled
            className="h-13 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-400 pl-11 select-none opacity-80"
          />
        </div>
      </div>

      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Apartment Currency</label>
        <div className="relative flex items-center">
          <DollarSign className="absolute left-4 h-4.5 w-4.5 text-zinc-550" />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            disabled={!isAdmin}
            className="w-full h-13 bg-[#181a1b] border border-zinc-900 rounded-xl text-zinc-200 pl-11 pr-3 cursor-pointer disabled:opacity-60"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        {!isAdmin && <p className="text-[8px] text-zinc-600 mt-1">Only apartment admins can change the currency.</p>}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-bold rounded-xl cursor-pointer disabled:opacity-50"
      >
        {loading ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
