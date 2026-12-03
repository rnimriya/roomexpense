"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, CheckCircle2 } from "lucide-react";

export function PaywallUpgradeModal({
  open,
  onOpenChange,
  tier,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apartmentId?: string;
  tier: "BASIC" | "PRO";
  onSuccess?: () => void;
}) {
  const isBasic = tier === "BASIC";
  const costUSD = isBasic ? "$5.00" : "$12.00";
  const rateUSD = isBasic ? "$2.50" : "$4.00";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl relative overflow-hidden p-6 select-none">
        <div className="absolute top-0 right-0 bg-[#82d0ad]/10 border-b border-l border-[#82d0ad]/20 px-3 py-1 text-[9px] font-bold text-[#82d0ad] rounded-bl-xl uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="h-3 w-3" /> Coming Soon
        </div>

        <DialogHeader className="items-center text-center mt-4">
          <div className="h-14 w-14 bg-[#82d0ad]/10 rounded-full flex items-center justify-center mb-2">
            <Sparkles className="h-6 w-6 text-[#82d0ad]" />
          </div>
          <DialogTitle className="text-xl font-black text-zinc-100">Rentify {isBasic ? "Basic" : "Pro"}</DialogTitle>
          <p className="text-xs text-zinc-450 mt-1.5 max-w-xs mx-auto leading-relaxed">
            Your apartment has reached the roommate limit of its current plan. Paid upgrades are not
            available yet — billing is being set up and will be enabled soon.
          </p>
        </DialogHeader>

        <div className="my-5 p-4 bg-zinc-950 border border-zinc-850 rounded-2xl space-y-3.5 text-left">
          <div className="flex justify-between items-center text-xs">
            <span className="text-zinc-450 font-medium">Planned pricing:</span>
            <span className="text-zinc-200 font-bold">{rateUSD} / roommate / month</span>
          </div>
          <div className="border-t border-zinc-850 pt-3 flex justify-between items-center">
            <p className="text-xs font-bold text-zinc-100">Monthly Cost</p>
            <p className="text-base font-black text-white">{costUSD} / month</p>
          </div>
        </div>

        <div className="space-y-2 mb-6 text-left">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <CheckCircle2 className="h-4 w-4 text-[#82d0ad] shrink-0" />
            <span>{isBasic ? "Up to 5 roommates per apartment" : "Unlimited roommates per apartment"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <CheckCircle2 className="h-4 w-4 text-[#82d0ad] shrink-0" />
            <span>Split templates & recurring bills</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
        >
          Got it
        </button>
      </DialogContent>
    </Dialog>
  );
}
