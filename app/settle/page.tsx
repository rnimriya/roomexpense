"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Check, DollarSign, CreditCard, ArrowRight, Banknote, Smartphone, Copy, MessageSquare } from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { Avatar } from "@/components/ui/avatar";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { getPeopleYouOweAction, createSettlementAction } from "@/app/actions";
import { StripeCheckoutModal } from "@/components/StripeCheckoutModal";
import { venmoLink, cashAppLink, upiLink, zelleText } from "@/lib/payment-links";
import { actionErrorMessage } from "@/lib/action-error";

export default function SettleUpPage() {
  const router = useRouter();
  const { data: session } = useSession();
  
  const [peopleYouOwe, setPeopleYouOwe] = useState<any[]>([]);
  const [payeeId, setPayeeId] = useState<string>("");
  const [amountStr, setAmountStr] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [method, setMethod] = useState<string>("cash");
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
      const res = await createSettlementAction({
        payerId: currentUserId,
        payeeId,
        amount: amountCents,
        note: note.trim() || undefined,
      });
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Payment recorded!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      toast.error(actionErrorMessage(error, "Failed to record payment. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-dvh bg-[#0c0e0e] text-zinc-50 relative overflow-hidden select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-6 sm:p-6">
        <button onClick={() => router.push("/dashboard")} aria-label="Back" className="p-2 rounded-full hover:bg-zinc-900 transition-colors">
          <ArrowLeft className="h-5 w-5 text-zinc-400" />
        </button>
        <span className="font-extrabold text-white text-base tracking-wide">
          Settle Up
        </span>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 px-3 sm:px-6 pt-4 pb-6 overflow-y-auto text-left">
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
          <form onSubmit={handleSubmit} className="flex flex-col min-h-full space-y-6">
            <div className="space-y-6 flex-1">
              <div>
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-3">WHO DID YOU PAY?</label>
                <CustomSelect
                  value={payeeId}
                  onChange={setPayeeId}
                  ariaLabel="Who did you pay"
                  placeholder="Select roommate"
                  options={peopleYouOwe.map((p) => ({
                    value: p.userId,
                    label: `${p.user?.name || "Roommate"} (You owe $${(p.amountOwed / 100).toFixed(2)})`,
                  }))}
                  triggerClassName="w-full h-14 bg-[#1e2021] border border-zinc-900 text-sm rounded-xl px-4 text-zinc-200"
                />
              </div>

              {/* Duo avatars (v0 pattern) */}
              {selectedPayee && (
                <div className="flex items-start justify-center gap-4 pt-1">
                  <div className="flex flex-col items-center gap-2">
                    <Avatar className="h-[58px] w-[58px] border-2 border-[#82d0ad]/40 overflow-hidden relative">
                      <SafeAvatarImage src={session?.user?.image} alt="You" iconClassName="h-6 w-6 text-[#82d0ad]" />
                    </Avatar>
                    <span className="text-[11px] font-bold text-zinc-400">You</span>
                  </div>
                  <div className="h-11 w-11 mt-1.5 rounded-full bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                    <ArrowRight className="h-5 w-5 text-[#82d0ad]" />
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <Avatar className="h-[58px] w-[58px] border-2 border-zinc-800 overflow-hidden relative">
                      <SafeAvatarImage src={selectedPayee.user?.image} alt={payeeName} iconClassName="h-6 w-6 text-[#82d0ad]" />
                    </Avatar>
                    <span className="text-[11px] font-bold text-zinc-400">{payeeName.split(" ")[0]}</span>
                  </div>
                </div>
              )}

              <div className="text-center">
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-3" htmlFor="amount">AMOUNT</label>
                <div className="relative flex items-center max-w-[260px] mx-auto">
                  <DollarSign className="absolute left-4 h-5 w-5 text-zinc-500" />
                  <Input id="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-14 bg-[#1e2021] border-zinc-900 text-lg font-bold rounded-xl pl-11 text-center focus-visible:ring-[#82d0ad]/50 text-zinc-200"
                  />
                </div>
                {selectedPayee && paymentCents > 0 && paymentCents === selectedPayee.amountOwed && (
                  <span className="inline-flex items-center gap-1 mt-3 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#82d0ad]/15 text-[#82d0ad]">
                    <Check className="h-3 w-3" /> Clears full balance
                  </span>
                )}
              </div>

              {/* Payment methods (v0 rows) */}
              {payeeId && paymentAmount > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Payment method</p>

                  <button
                    type="button"
                    onClick={() => { setMethod("card"); setStripeOpen(true); }}
                    className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left cursor-pointer transition-colors ${
                      method === "card" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                    }`}
                  >
                    <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                      <CreditCard className="h-4.5 w-4.5 text-[#82d0ad]" />
                    </span>
                    <span className="flex-1">
                      <b className="block text-sm font-extrabold text-zinc-100">Pay by Card</b>
                      <small className="text-[11px] text-zinc-500 font-semibold">Card payment via Stripe</small>
                    </span>
                    <span className={`h-5 w-5 rounded-full shrink-0 ${method === "card" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                  </button>

                  {venmo && (
                    <a
                      href={venmo}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setMethod("venmo")}
                      className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left transition-colors ${
                        method === "venmo" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                      }`}
                    >
                      <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                        <Smartphone className="h-4.5 w-4.5 text-[#82d0ad]" />
                      </span>
                      <span className="flex-1">
                        <b className="block text-sm font-extrabold text-zinc-100">Venmo</b>
                        <small className="text-[11px] text-zinc-500 font-semibold">@{selectedPayee?.user?.venmoHandle} · instant</small>
                      </span>
                      <span className={`h-5 w-5 rounded-full shrink-0 ${method === "venmo" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                    </a>
                  )}

                  {cashApp && (
                    <a
                      href={cashApp}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setMethod("cashapp")}
                      className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left transition-colors ${
                        method === "cashapp" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                      }`}
                    >
                      <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                        <Smartphone className="h-4.5 w-4.5 text-[#82d0ad]" />
                      </span>
                      <span className="flex-1">
                        <b className="block text-sm font-extrabold text-zinc-100">Cash App</b>
                        <small className="text-[11px] text-zinc-500 font-semibold">${selectedPayee?.user?.cashAppHandle}</small>
                      </span>
                      <span className={`h-5 w-5 rounded-full shrink-0 ${method === "cashapp" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                    </a>
                  )}

                  {upi && (
                    <a
                      href={upi}
                      onClick={() => setMethod("upi")}
                      className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left transition-colors ${
                        method === "upi" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                      }`}
                    >
                      <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                        <Smartphone className="h-4.5 w-4.5 text-[#82d0ad]" />
                      </span>
                      <span className="flex-1">
                        <b className="block text-sm font-extrabold text-zinc-100">UPI</b>
                        <small className="text-[11px] text-zinc-500 font-semibold">{selectedPayee?.user?.upiId}</small>
                      </span>
                      <span className={`h-5 w-5 rounded-full shrink-0 ${method === "upi" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                    </a>
                  )}

                  {zelle && (
                    <button
                      type="button"
                      onClick={() => { setMethod("zelle"); copyZelle(); }}
                      className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left cursor-pointer transition-colors ${
                        method === "zelle" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                      }`}
                    >
                      <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                        <Copy className="h-4.5 w-4.5 text-[#82d0ad]" />
                      </span>
                      <span className="flex-1">
                        <b className="block text-sm font-extrabold text-zinc-100">Zelle</b>
                        <small className="text-[11px] text-zinc-500 font-semibold">Tap to copy details</small>
                      </span>
                      <span className={`h-5 w-5 rounded-full shrink-0 ${method === "zelle" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMethod("cash")}
                    className={`w-full flex items-center gap-3 p-3 rounded-[16px] border-[1.5px] text-left cursor-pointer transition-colors ${
                      method === "cash" ? "border-[#82d0ad] bg-[#82d0ad]/10" : "border-zinc-900 bg-[#181a1b] hover:border-zinc-700"
                    }`}
                  >
                    <span className="h-9 w-9 rounded-[12px] bg-[#82d0ad]/10 flex items-center justify-center shrink-0">
                      <Banknote className="h-4.5 w-4.5 text-[#82d0ad]" />
                    </span>
                    <span className="flex-1">
                      <b className="block text-sm font-extrabold text-zinc-100">Cash</b>
                      <small className="text-[11px] text-zinc-500 font-semibold">Record a cash payment</small>
                    </span>
                    <span className={`h-5 w-5 rounded-full shrink-0 ${method === "cash" ? "border-[6px] border-[#82d0ad]" : "border-2 border-zinc-700"}`} />
                  </button>

                  {!hasAnyHandle && (
                    <p className="text-[10px] text-zinc-550 text-center leading-relaxed">
                      {payeeName} has not saved a Venmo, Cash App, Zelle, or UPI handle yet — ask them to add one in Profile → Account Information.
                    </p>
                  )}
                  <p className="text-[9px] text-zinc-550 text-center leading-relaxed">
                    Card payments are not configured yet. Pay your roommate directly, then record the payment here so balances stay correct.
                  </p>
                </div>
              )}

              {/* Note */}
              <div className="relative flex items-center">
                <MessageSquare className="absolute left-4 h-4 w-4 text-zinc-500" />
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a note (optional)"
                  maxLength={200}
                  className="h-12 bg-[#181a1b] border-zinc-900 rounded-[16px] text-sm pl-11 text-zinc-200"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!payeeId || !amountStr || parseFloat(amountStr) <= 0 || loading}
              className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-[15px] mt-auto mb-48 shrink-0 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              {loading ? "Recording..." : "Record payment"}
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
