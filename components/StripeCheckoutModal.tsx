"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CreditCard, Lock, Loader2 } from "lucide-react";

export function StripeCheckoutModal({
  open,
  onOpenChange,
  amountCents,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amountCents: number;
  payerId?: string;
  payeeId?: string;
  onSuccess?: () => void;
}) {
  const amount = (amountCents / 100).toFixed(2);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-100">
            <CreditCard className="h-5 w-5 text-[#82d0ad]" /> Pay by Card
          </DialogTitle>
          <DialogDescription className="text-zinc-400 text-xs">
            Card payments are not configured yet, so this payment of ${amount} cannot be processed in the app.
            Please pay your roommate directly (cash, Venmo, or bank transfer) and then record it with the
            &quot;Settle&quot; button so balances stay correct.
          </DialogDescription>
        </DialogHeader>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="w-full h-11 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] rounded-xl font-bold text-sm cursor-pointer mt-2"
        >
          Got it
        </button>
      </DialogContent>
    </Dialog>
  );
}
