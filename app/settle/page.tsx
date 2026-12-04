"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Check, DollarSign, CreditCard } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { getPeopleYouOweAction, createSettlementAction } from "@/app/actions";
import { StripeCheckoutModal } from "@/components/StripeCheckoutModal";
import { venmoLink, cashAppLink, upiLink, zelleText } from "@/lib/payment-links";

export default function SettleUpPage() {
  const router = useRouter();
  const { data: session } = useSession();
  
  const [peopleYouOwe, setPeopleYouOwe] = useState<any[]>([]);
  const [payeeId, setPayeeId] = useState<string>("");
  const [amountStr, setAmountStr] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [stripeOpen, setStripeOpen] = useState(false);

  const currentUserId = (session?.user as { id?: string })?.id;
  useEffect(() => {
    if (session && !currentUserId) router.replace("/login");
  }, [session, currentUserId, router]);

  // Fetch people the user owes from database
  useEffect(() => {
    async function loadOwedData() {
      if (session?.user) {
        try {
          const data = await getPeopleYouOweAction(currentUserId);
          setPeopleYouOwe(data);
        } catch (error) {
          console.error("Failed to load debts", error);
        } finally {
          setFetching(false);
        }
      }
    }
    loadOwedData();
  }, [session, currentUserId]);

  // When a payee is selected, default the amount to what is owed
  useEffect(() => {
    if (payeeId) {
      const person = peopleYouOwe.find(p => p.userId === payeeId);
      if (person) {
        setAmountStr((person.amountOwed / 100).toFixed(2));
      }
    }
  }, [payeeId, peopleYouOwe]);

  const selectedPayee = peopleYouOwe.find(p => p.userId === payeeId);
  const payeeName = selectedPayee?.user?.name || "Roommate";
  const paymentAmount = parseFloat(amountStr) || 0;
  const paymentCents = Math.round(paymentAmount * 100);

  // Payment deep links (only when the roommate saved that handle in their profile)
  const venmo = selectedPayee?.user?.venmoHandle
    ? venmoLink(selectedPayee.user.venmoHandle, paymentCents)
    : null;
  const cashApp = selectedPayee?.user?.cashAppHandle
    ? cashAppLink(selectedPayee.user.cashAppHandle, paymentCents)
    : null;
  const upi = selectedPayee?.user?.upiId ? upiLink(selectedPayee.user.upiId, paymentCents) : null;
  const zelle = selectedPayee?.user?.zelleHandle
    ? zelleText(selectedPayee.user.zelleHandle, paymentCents)
    : null;
  const hasAnyHandle = Boolean(venmo || cashApp || upi || zelle);

  const copyZelle = async () => {
    if (!zelle) return;
    try {
      await navigator.clipboard.writeText(zelle);
      toast.success("Zelle details copied.");
    } catch {
      toast.error("Could not copy. Long-press to copy manually.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payeeId || !amountStr || loading) return;

    setLoading(true);
    const amountCents = Math.round(parseFloat(amountStr) * 100);

    try {
      await createSettlementAction({
        payerId: currentUserId,
        payeeId,
        amount: amountCents,
      });
      toast.success("Payment recorded!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to record payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0c0e0e] text-zinc-50 relative overflow-hidden select-none">
      {/* Header */}
      <div className="flex items-center justify-between p-6">
        <button onClick={() => router.push("/dashboard")} className="p-2 -ml-2 rounded-full hover:bg-zinc-900 transition-colors">
          <ArrowLeft className="h-5 w-5 text-zinc-400" />
        </button>
        <span className="font-extrabold text-white text-base tracking-wide">
          Settle Up
        </span>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 px-6 pt-4 pb-36 overflow-y-auto text-left">
        {fetching ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-zinc-550 font-medium text-xs">Loading your debts...</p>
          </div>
        ) : peopleYouOwe.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[70vh] text-center max-w-xs mx-auto">
            <div className="h-16 w-16 bg-[#82d0ad]/10 rounded-full flex items-center justify-center mb-6">
              <Check className="h-8 w-8 text-[#82d0ad]" />
            </div>
            <h2 className="text-xl font-black text-white mb-2">You're all settled!</h2>
            <p className="text-xs text-zinc-500 leading-relaxed">You don't owe anyone right now.</p>
            <button 
              type="button"
              onClick={() => router.push("/dashboard")}
              className="mt-8 h-13 px-8 bg-[#82d0ad] text-zinc-950 font-black rounded-xl w-full cursor-pointer hover:bg-[#71bda0]"
            >
              Go to Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col h-full space-y-6">
            <div className="space-y-6 flex-1">
              <div>
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-3">WHO DID YOU PAY?</label>
                <Select value={payeeId} onValueChange={(val) => setPayeeId(val || "")} items={peopleYouOwe.map((p) => ({ value: p.userId, label: `${p.user?.name || "Roommate"} (You owe $${(p.amountOwed / 100).toFixed(2)})` }))}>
                  <SelectTrigger className="w-full h-14 bg-[#1e2021] border-zinc-900 text-sm rounded-xl px-4 focus:ring-[#82d0ad]/20 text-zinc-200">
                    <SelectValue placeholder="Select roommate" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800 text-zinc-100">
                    {peopleYouOwe.map(person => (
                      <SelectItem key={person.userId} value={person.userId} className="focus:bg-zinc-800 py-3">
                        {person.user?.name} (You owe ${(person.amountOwed / 100).toFixed(2)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-3">AMOUNT</label>
                <div className="relative flex items-center">
                  <DollarSign className="absolute left-4 h-5 w-5 text-zinc-500" />
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-14 bg-[#1e2021] border-zinc-900 text-lg font-bold rounded-xl pl-11 focus-visible:ring-[#82d0ad]/50 text-zinc-200"
                  />
                </div>
              </div>

              {/* V2 Payment Integrations Launch UI */}
              {payeeId && paymentAmount > 0 && (
                <div className="bg-[#181a1b] border border-zinc-900 p-5 rounded-[20px] space-y-4">
                  <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Choose Payment Method</p>
                  
                  {/* Stripe Trigger */}
                  <button
                    type="button"
                    onClick={() => setStripeOpen(true)}
                    className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform text-xs cursor-pointer shadow-[0_0_20px_-5px_rgba(130,208,173,0.3)]"
                  >
                    <CreditCard className="h-4.5 w-4.5" /> Pay by Card
                  </button>

                  {hasAnyHandle ? (
                    <div className="flex flex-wrap gap-2">
                      {venmo && (
                        <a
                          href={venmo}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 min-w-[100px] h-11 bg-zinc-900 border border-zinc-850 hover:bg-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition-transform text-xs text-center"
                        >
                          Venmo
                        </a>
                      )}
                      {cashApp && (
                        <a
                          href={cashApp}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 min-w-[100px] h-11 bg-zinc-900 border border-zinc-850 hover:bg-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition-transform text-xs text-center"
                        >
                          Cash App
                        </a>
                      )}
                      {upi && (
                        <a
                          href={upi}
                          className="flex-1 min-w-[100px] h-11 bg-zinc-900 border border-zinc-850 hover:bg-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition-transform text-xs text-center"
                        >
                          UPI
                        </a>
                      )}
                      {zelle && (
                        <button
                          type="button"
                          onClick={copyZelle}
                          className="flex-1 min-w-[100px] h-11 bg-zinc-900 border border-zinc-850 hover:bg-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1 active:scale-95 transition-transform text-xs text-center cursor-pointer"
                        >
                          Copy Zelle
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-550 text-center leading-relaxed">
                      {payeeName} has not saved a Venmo, Cash App, Zelle, or UPI handle yet — ask them to add one in Profile → Account Information.
                    </p>
                  )}
                  <p className="text-[9px] text-zinc-550 text-center leading-relaxed">
                    Card payments are not configured yet. Pay your roommate directly, then record the payment here so balances stay correct.
                  </p>
                </div>
              )}
            </div>

            <button 
              type="submit"
              disabled={!payeeId || !amountStr || parseFloat(amountStr) <= 0 || loading}
              className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-xl mt-auto shrink-0 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              {loading ? "Recording..." : "Record Manual Cash Payment"}
            </button>
          </form>
        )}
      </div>

      {/* Stripe Connect Modal */}
      {stripeOpen && (
        <StripeCheckoutModal
          open={stripeOpen}
          onOpenChange={setStripeOpen}
          amountCents={Math.round(paymentAmount * 100)}
        />
      )}
    </div>
  );
}
