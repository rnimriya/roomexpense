"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, CheckCircle2, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { actionErrorMessage } from "@/lib/action-error";

const PAYPAL_CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

type Period = "MONTHLY" | "YEARLY";
const PRICES: Record<Period, string> = { MONTHLY: "4.98", YEARLY: "39.99" };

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

/**
 * Premium upgrade: flat per-household price ($4.98/mo or $39.99/yr), one payer.
 * New households start with a 7-day free Premium trial.
 * PayPal (in-modal buttons) and Card/Stripe (hosted checkout redirect).
 * Unconfigured providers show an honest "not available yet" state.
 */
export function PaywallUpgradeModal({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  apartmentId?: string;
  // Legacy props kept so older call sites keep compiling; ignored now.
  tier?: "BASIC" | "PRO";
  memberCount?: number;
  onSuccess?: () => void;
}) {
  const [period, setPeriod] = useState<Period>("MONTHLY");
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState(false);
  const [sdkAttempt, setSdkAttempt] = useState(0);
  const [processing, setProcessing] = useState(false);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const renderedRef = useRef(false);
  const periodRef = useRef<Period>(period);
  periodRef.current = period;

  // If the PayPal SDK script fails (blocked, offline, CDN error) the dialog
  // must not sit on "Loading PayPal…" forever — surface an error + Retry.
  useEffect(() => {
    if (!open || !PAYPAL_CLIENT_ID || sdkReady) return;
    const timer = window.setTimeout(() => setSdkError(true), 10000);
    return () => window.clearTimeout(timer);
  }, [open, sdkReady, sdkAttempt]);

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
          body: JSON.stringify({ plan: "PREMIUM", period: periodRef.current }),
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
          toast.success("Rentify Premium activated for your household!");
          onSuccess?.();
          onOpenChange(false);
        } catch (err) {
          toast.error(actionErrorMessage(err, "Payment failed. Please try again."));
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
  }, [open, sdkReady, onSuccess, onOpenChange]);

  const handleStripe = async () => {
    setProcessing(true);
    try {
      const res = await fetch("/api/stripe/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Could not start card checkout.");
      }
      window.location.href = data.url;
    } catch (err) {
      toast.error(actionErrorMessage(err, "Card checkout failed. Please try again."));
      setProcessing(false);
    }
  };

  const anyConfigured = Boolean(PAYPAL_CLIENT_ID || STRIPE_PUBLISHABLE_KEY);

  return (
    <>
      {PAYPAL_CLIENT_ID && open && (
        <Script
          key={sdkAttempt}
          src={`https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(PAYPAL_CLIENT_ID)}&currency=USD&intent=capture`}
          strategy="afterInteractive"
          onLoad={() => {
            setSdkError(false);
            setSdkReady(true);
          }}
          onError={() => setSdkError(true)}
        />
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl relative overflow-hidden p-6 select-none">
          <div className="absolute top-0 right-0 bg-[#82d0ad]/10 border-b border-l border-[#82d0ad]/20 px-3 py-1 text-[9px] font-bold text-[#82d0ad] rounded-bl-xl uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="h-3 w-3" /> {anyConfigured ? "Premium" : "Coming Soon"}
          </div>

          <DialogHeader className="items-center text-center mt-4">
            <div className="h-14 w-14 bg-[#82d0ad]/10 rounded-full flex items-center justify-center mb-2">
              <Sparkles className="h-6 w-6 text-[#82d0ad]" />
            </div>
            <DialogTitle className="text-xl font-black text-zinc-100">Rentify Premium</DialogTitle>
            <p className="text-xs text-zinc-450 mt-1.5 max-w-xs mx-auto leading-relaxed">
              One flat price for your whole household — one person pays, everyone is covered.
              New households get a 7-day free Premium trial.
              {anyConfigured
                ? ""
                : " Paid upgrades are not available yet — billing is being set up and will be enabled soon."}
            </p>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 my-4">
            {(["MONTHLY", "YEARLY"] as Period[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  period === p
                    ? "bg-[#82d0ad]/10 border-[#82d0ad]/40"
                    : "bg-[#0c0e0e] border-zinc-850 hover:border-zinc-700"
                }`}
              >
                <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                  {p === "MONTHLY" ? "Monthly" : "Yearly"}
                </p>
                <p className="text-base font-black text-white mt-1">
                  ${PRICES[p]}
                  <span className="text-[10px] font-bold text-zinc-500"> /{p === "MONTHLY" ? "month" : "year"}</span>
                </p>

              </button>
            ))}
          </div>

          <div className="space-y-2 mb-5 text-left">
            {[
              "Unlimited members (Free plan: up to 3)",
              "CSV import from Splitwise and other apps",
              "Security-deposit tracking for the whole household",
            ].map((line) => (
              <div key={line} className="flex items-center gap-2 text-xs text-zinc-400">
                <CheckCircle2 className="h-4 w-4 text-[#82d0ad] shrink-0" />
                <span>{line}</span>
              </div>
            ))}
          </div>

          {anyConfigured ? (
            <div className="space-y-3">
              {STRIPE_PUBLISHABLE_KEY && (
                <button
                  type="button"
                  onClick={handleStripe}
                  disabled={processing}
                  className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform text-sm cursor-pointer disabled:opacity-50"
                >
                  <CreditCard className="h-4.5 w-4.5" /> Pay by Card — ${PRICES[period]}
                </button>
              )}
              {PAYPAL_CLIENT_ID && (
                <div>
                  <div ref={buttonsRef} className="min-h-[45px]" />
                  {!sdkReady && !sdkError && (
                    <p className="text-[10px] text-zinc-500 text-center mt-2">Loading PayPal…</p>
                  )}
                  {!sdkReady && sdkError && (
                    <div className="text-center mt-2">
                      <p className="text-[10px] text-zinc-400">
                        PayPal could not load — check connection and retry.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSdkError(false);
                          setSdkAttempt((n) => n + 1);
                        }}
                        className="mt-2 px-4 h-9 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-lg text-xs cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>
              )}
              {processing && <p className="text-[10px] text-zinc-500 text-center">Processing…</p>}
              {!STRIPE_PUBLISHABLE_KEY && (
                <p className="text-[10px] text-zinc-550 text-center">Card payments are not available yet.</p>
              )}
              {!PAYPAL_CLIENT_ID && (
                <p className="text-[10px] text-zinc-550 text-center">PayPal is not available yet.</p>
              )}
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
