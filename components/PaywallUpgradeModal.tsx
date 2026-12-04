"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const PAYPAL_CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

declare global {
  interface Window {
    paypal?: {
      Buttons: (config: {
        style?: Record<string, string>;
        createOrder: () => Promise<string>;
        onApprove: (data: { orderID: string }) => Promise<void>;
        onError?: (err: unknown) => void;
      }) => { render: (el: HTMLElement) => Promise<void>; close?: () => void };
    };
  }
}

export function PaywallUpgradeModal({
  open,
  onOpenChange,
  tier,
  memberCount = 1,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apartmentId?: string;
  tier: "BASIC" | "PRO";
  memberCount?: number;
  onSuccess?: () => void;
}) {
  const isBasic = tier === "BASIC";
  const rateUSD = isBasic ? 2.5 : 4.0;
  const totalUSD = (rateUSD * Math.max(1, memberCount)).toFixed(2);
  const [sdkReady, setSdkReady] = useState(false);
  const [processing, setProcessing] = useState(false);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const renderedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      renderedRef.current = false;
      return;
    }
    if (!PAYPAL_CLIENT_ID || !sdkReady || renderedRef.current || !buttonsRef.current || !window.paypal) {
      return;
    }
    renderedRef.current = true;
    const buttons = window.paypal.Buttons({
      style: { layout: "vertical", color: "gold", shape: "rect", label: "paypal" },
      createOrder: async () => {
        const res = await fetch("/api/paypal/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: tier }),
        });
        const data = (await res.json()) as { id?: string; error?: string };
        if (!res.ok || !data.id) {
          throw new Error(data.error || "Could not start checkout.");
        }
        return data.id;
      },
      onApprove: async (data) => {
        setProcessing(true);
        try {
          const res = await fetch("/api/paypal/capture-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: data.orderID }),
          });
          const result = (await res.json()) as { status?: string; error?: string };
          if (!res.ok || result.status !== "COMPLETED") {
            throw new Error(result.error || "Payment was not completed.");
          }
          toast.success(`Rentify ${isBasic ? "Basic" : "Pro"} activated for 30 days!`);
          onSuccess?.();
          onOpenChange(false);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Payment failed. Please try again.");
        } finally {
          setProcessing(false);
        }
      },
      onError: () => {
        toast.error("PayPal checkout ran into a problem. Please try again.");
      },
    });
    buttons.render(buttonsRef.current).catch(() => undefined);
    return () => {
      buttons.close?.();
      renderedRef.current = false;
    };
  }, [open, sdkReady, tier, isBasic, onSuccess, onOpenChange]);

  return (
    <>
      {PAYPAL_CLIENT_ID && open && (
        <Script
          src={`https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(PAYPAL_CLIENT_ID)}&currency=USD&intent=capture`}
          strategy="afterInteractive"
          onLoad={() => setSdkReady(true)}
        />
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl relative overflow-hidden p-6 select-none">
          <div className="absolute top-0 right-0 bg-[#82d0ad]/10 border-b border-l border-[#82d0ad]/20 px-3 py-1 text-[9px] font-bold text-[#82d0ad] rounded-bl-xl uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="h-3 w-3" /> {PAYPAL_CLIENT_ID ? "PayPal Checkout" : "Coming Soon"}
          </div>

          <DialogHeader className="items-center text-center mt-4">
            <div className="h-14 w-14 bg-[#82d0ad]/10 rounded-full flex items-center justify-center mb-2">
              <Sparkles className="h-6 w-6 text-[#82d0ad]" />
            </div>
            <DialogTitle className="text-xl font-black text-zinc-100">Rentify {isBasic ? "Basic" : "Pro"}</DialogTitle>
            <p className="text-xs text-zinc-450 mt-1.5 max-w-xs mx-auto leading-relaxed">
              Your apartment has reached the roommate limit of its current plan.
              {PAYPAL_CLIENT_ID
                ? " Pay with PayPal to upgrade for 30 days."
                : " Paid upgrades are not available yet — billing is being set up and will be enabled soon."}
            </p>
          </DialogHeader>

          <div className="my-5 p-4 bg-[#0c0e0e] border border-zinc-850 rounded-2xl space-y-3.5 text-left">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-450 font-medium">Pricing:</span>
              <span className="text-zinc-200 font-bold">${rateUSD.toFixed(2)} / roommate / month</span>
            </div>
            <div className="border-t border-zinc-850 pt-3 flex justify-between items-center">
              <p className="text-xs font-bold text-zinc-100">Total for 30 days ({memberCount} roommate{memberCount === 1 ? "" : "s"})</p>
              <p className="text-base font-black text-white">${totalUSD}</p>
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

          {PAYPAL_CLIENT_ID ? (
            <div>
              <div ref={buttonsRef} className="min-h-[45px]" />
              {processing && <p className="text-[10px] text-zinc-500 text-center mt-2">Confirming payment…</p>}
              {!sdkReady && <p className="text-[10px] text-zinc-500 text-center mt-2">Loading PayPal…</p>}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              Got it
            </button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
