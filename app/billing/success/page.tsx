"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

function BillingSuccessInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<"checking" | "ok" | "error">("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const sessionId = params.get("session_id");
    if (!sessionId) {
      setState("error");
      setMessage("Missing checkout session.");
      return;
    }
    (async () => {
      try {
        const res = await fetch("/api/stripe/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await res.json()) as { status?: string; error?: string };
        if (!res.ok || data.status !== "COMPLETED") {
          throw new Error(data.error || "Payment could not be confirmed.");
        }
        setState("ok");
      } catch (err) {
        setState("error");
        setMessage(err instanceof Error ? err.message : "Payment could not be confirmed.");
      }
    })();
  }, [params]);

  return (
    <div className="flex flex-col h-screen bg-[#0c0e0e] text-zinc-50 items-center justify-center px-3 sm:px-3 sm:px-6 text-center">
      {state === "checking" && (
        <>
          <Loader2 className="h-10 w-10 text-[#82d0ad] animate-spin mb-4" />
          <p className="text-sm font-bold">Confirming your payment…</p>
        </>
      )}
      {state === "ok" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-[#82d0ad] mb-4" />
          <h1 className="text-xl font-black mb-2">Premium is active</h1>
          <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
            Your whole household is on Rentify Premium. CSV import and deposit tracking are unlocked.
          </p>
          <button
            type="button"
            onClick={() => router.push("/roommates")}
            className="mt-8 h-13 px-8 bg-[#82d0ad] text-zinc-950 font-black rounded-xl cursor-pointer hover:bg-[#71bda0]"
          >
            Back to Roommates
          </button>
        </>
      )}
      {state === "error" && (
        <>
          <XCircle className="h-12 w-12 text-red-400 mb-4" />
          <h1 className="text-xl font-black mb-2">Payment not confirmed</h1>
          <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">{message}</p>
          <button
            type="button"
            onClick={() => router.push("/roommates")}
            className="mt-8 h-13 px-8 bg-[#82d0ad] text-zinc-950 font-black rounded-xl cursor-pointer hover:bg-[#71bda0]"
          >
            Back to Roommates
          </button>
        </>
      )}
    </div>
  );
}

export default function BillingSuccessPage() {
  return (
    <Suspense>
      <BillingSuccessInner />
    </Suspense>
  );
}
