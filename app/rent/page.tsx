"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Home, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { getApartmentMembersAction, createExpenseAction } from "@/app/actions";
import { splitRentEqual, splitRentBySqft, splitRentByIncome, splitRentProrated } from "@/lib/rent-split";
import { currencySymbol } from "@/lib/format";
import { actionErrorMessage } from "@/lib/action-error";

type Member = { userId: string; isAdmin: boolean; user: { id: string; name: string | null; email: string | null; image: string | null } };
type Mode = "EQUAL" | "SQFT" | "INCOME" | "PRORATED";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "EQUAL", label: "Equal", hint: "Everyone pays the same." },
  { id: "SQFT", label: "By room size", hint: "Bigger room pays more (sq ft)." },
  { id: "INCOME", label: "By income", hint: "Higher income pays more." },
  { id: "PRORATED", label: "Prorated", hint: "Days lived this month (move-in/out)." },
];

export default function RentSplitPage() {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [rent, setRent] = useState("");
  const [mode, setMode] = useState<Mode>("EQUAL");
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await getApartmentMembersAction();
        setMembers(data.members);
        setCurrency(data.currency);
      } catch {
        toast.error("Could not load roommates.");
      }
    })();
  }, []);

  const symbol = currencySymbol(currency);
  const rentCents = Math.round(parseFloat(rent) * 100) || 0;

  const shares = useMemo(() => {
    if (members.length === 0 || rentCents <= 0) return [];
    if (mode === "EQUAL") return splitRentEqual(rentCents, members.map((m) => m.userId));
    if (mode === "SQFT")
      return splitRentBySqft(rentCents, members.map((m) => ({ userId: m.userId, sqft: parseFloat(inputs[m.userId] || "0") || 0 })));
    if (mode === "INCOME")
      return splitRentByIncome(rentCents, members.map((m) => ({ userId: m.userId, income: parseFloat(inputs[m.userId] || "0") || 0 })));
    return splitRentProrated(rentCents, members.map((m) => ({ userId: m.userId, daysPresent: parseInt(inputs[m.userId] || "30", 10) || 0 })));
  }, [members, rentCents, mode, inputs]);

  const inputLabel = mode === "SQFT" ? "Room size (sq ft)" : mode === "INCOME" ? "Monthly income" : "Days lived this month";

  const handleCreate = async () => {
    if (shares.length === 0) return;
    setBusy(true);
    try {
      await createExpenseAction({
        description: "Rent",
        totalAmount: rentCents,
        splitType: "EXACT",
        category: "Rent",
        isRecurring: true,
        recurringInterval: "MONTHLY",
        customSplits: shares.map((s) => ({ userId: s.userId, amount: s.amountCents })),
      });
      toast.success("Rent expense created.");
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not create rent expense."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide">Rent Split Calculator</span>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-6 text-left overflow-y-auto">
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2" htmlFor="total-monthly-rent">Total monthly rent</label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-zinc-500 font-bold">{symbol}</span>
            <Input id="total-monthly-rent"
              type="number"
              step="0.01"
              min="0"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              placeholder="2400"
              className="h-14 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-100 pl-9 text-lg font-bold"
            />
          </div>
        </div>

        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">Split method</label>
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  mode === m.id ? "bg-[#82d0ad]/10 border-[#82d0ad]/40" : "bg-[#181a1b] border-zinc-900 hover:border-zinc-700"
                }`}
              >
                <p className="text-xs font-black text-white">{m.label}</p>
                <p className="text-[9px] text-zinc-500 mt-0.5">{m.hint}</p>
              </button>
            ))}
          </div>
        </div>

        {mode !== "EQUAL" && (
          <div className="space-y-2">
            <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block">{inputLabel}</span>
            {members.map((m) => (
              <div key={m.userId} className="flex items-center gap-3 bg-[#181a1b] border border-zinc-900 rounded-xl px-3 py-2">
                <User className="h-4 w-4 text-zinc-500 shrink-0" />
                <span className="text-xs font-bold text-zinc-200 flex-1 truncate">{m.user.name || "Roommate"}</span>
                <Input aria-label={`${inputLabel} for ${m.user.name || "Roommate"}`}
                  type="number"
                  min="0"
                  value={inputs[m.userId] || ""}
                  onChange={(e) => setInputs((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                  placeholder={mode === "PRORATED" ? "30" : "0"}
                  className="h-10 w-28 bg-zinc-900 border-zinc-850 rounded-lg text-zinc-100 text-right"
                />
              </div>
            ))}
          </div>
        )}

        {shares.length > 0 && (
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Home className="h-4 w-4 text-[#82d0ad]" />
              <h3 className="font-black text-white text-sm">Each roommate pays</h3>
            </div>
            {shares.map((s) => {
              const member = members.find((m) => m.userId === s.userId);
              return (
                <div key={s.userId} className="flex justify-between items-center text-sm">
                  <span className="text-zinc-300 font-medium">{member?.user.name || "Roommate"}</span>
                  <span className="font-black text-[#82d0ad]">
                    {symbol}
                    {(s.amountCents / 100).toFixed(2)}
                  </span>
                </div>
              );
            })}
            <button
              type="button"
              onClick={handleCreate}
              disabled={busy}
              className="w-full h-12 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 font-black rounded-xl text-sm cursor-pointer disabled:opacity-50 active:scale-95 transition-transform mt-2"
            >
              {busy ? "Creating…" : "Create rent expense with this split"}
            </button>
            <p className="text-[9px] text-zinc-600 text-center">
              You are recorded as the payer; the split repeats monthly.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
