"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Landmark, Plus, RotateCcw, Trash2, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CustomSelect } from "@/components/CustomSelect";
import {
  getDepositsAction,
  addDepositAction,
  markDepositReturnedAction,
  deleteDepositAction,
} from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

type Deposit = {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  paidDate: string;
  returnedDate: string | null;
  notes: string | null;
};

export function DepositTracker({
  members,
  currencySymbol,
  onUpgrade,
}: {
  members: { userId: string; user: { name: string | null } }[];
  currencySymbol: string;
  onUpgrade: () => void;
}) {
  const router = useRouter();
  const [isPremium, setIsPremium] = useState(false);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const data = await getDepositsAction();
      setIsPremium(data.isPremium);
      setDeposits(data.deposits);
    } catch {
      // Section stays hidden on error; core roommates UI is unaffected.
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async () => {
    const cents = Math.round(parseFloat(amount) * 100);
    if (!userId || !Number.isFinite(cents) || cents <= 0) {
      toast.error("Pick a roommate and enter a valid amount.");
      return;
    }
    setBusy(true);
    try {
      await addDepositAction({ userId, amount: cents, notes: notes || undefined });
      toast.success("Deposit recorded.");
      setAmount("");
      setNotes("");
      await load();
      router.refresh();
    } catch (err: any) {
      if (err.message?.includes("PREMIUM_REQUIRED")) onUpgrade();
      else toast.error(actionErrorMessage(err, "Could not record deposit."));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReturned = async (id: string) => {
    try {
      await markDepositReturnedAction(id);
      await load();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not update deposit."));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDepositAction(id);
      await load();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not delete deposit."));
    }
  };

  if (!loaded) return null;

  return (
    <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-4">
      <div className="flex items-center gap-2">
        <Landmark className="h-4 w-4 text-[#82d0ad]" />
        <h3 className="font-black text-white text-sm">Security Deposits</h3>
        {!isPremium && (
          <span className="text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider text-[#82d0ad] bg-[#82d0ad]/10 border border-[#82d0ad]/20">
            Premium
          </span>
        )}
      </div>

      {!isPremium ? (
        <div className="space-y-3">
          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Track who paid how much security deposit and when it was returned — unlocked with Premium.
          </p>
          <button
            type="button"
            onClick={onUpgrade}
            className="h-10 px-4 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl text-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Sparkles className="h-3.5 w-3.5" /> Upgrade to Premium
          </button>
        </div>
      ) : (
        <>
          {deposits.length === 0 ? (
            <p className="text-[11px] text-zinc-500">No deposits recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {deposits.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 bg-zinc-900/40 border border-zinc-900 rounded-xl px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-150 truncate">
                      {d.userName} — {currencySymbol}
                      {(d.amount / 100).toFixed(2)}
                    </p>
                    <p className="text-[9px] text-zinc-550 mt-0.5">
                      Paid {new Date(d.paidDate).toLocaleDateString()}
                      {d.returnedDate
                        ? ` • Returned ${new Date(d.returnedDate).toLocaleDateString()}`
                        : " • Held"}
                      {d.notes ? ` • ${d.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleReturned(d.id)}
                      className="h-8 px-2.5 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 font-bold rounded-lg text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> {d.returnedDate ? "Undo" : "Returned"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(d.id)}
                      aria-label="Delete deposit"
                      className="h-8 w-8 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200 rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <CustomSelect
              value={userId}
              onChange={setUserId}
              ariaLabel="Roommate who paid the deposit"
              placeholder="Who paid?"
              options={members.map((m) => ({ value: m.userId, label: m.user.name || "Roommate" }))}
              triggerClassName="w-full h-11 bg-zinc-900 border border-zinc-850 rounded-xl px-3 text-xs font-bold text-zinc-200"
            />
            <div className="flex gap-2">
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="h-11 bg-zinc-900 border-zinc-850 rounded-xl text-sm text-zinc-100 flex-1"
              />
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Note (optional)"
                className="h-11 bg-zinc-900 border-zinc-850 rounded-xl text-sm text-zinc-100 flex-1"
              />
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={busy}
              className="w-full h-11 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 font-black rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 transition-transform"
            >
              <Plus className="h-4 w-4" /> Record Deposit
            </button>
          </div>
        </>
      )}
    </div>
  );
}
