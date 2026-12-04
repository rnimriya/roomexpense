"use client";

import { useEffect, useState } from "react";
import { BellRing, BellOff } from "lucide-react";
import { toast } from "sonner";
import { actionErrorMessage } from "@/lib/action-error";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Web Push subscribe/unsubscribe for this device.
 * Honest states: not configured on server, browser unsupported, permission denied.
 * Note: iOS only delivers Web Push to PWAs installed on the Home Screen.
 */
export function PushToggle() {
  const [state, setState] = useState<"loading" | "unconfigured" | "unsupported" | "off" | "on" | "denied">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
          setState("unsupported");
          return;
        }
        const res = await fetch("/api/push/subscribe");
        const data = (await res.json()) as { configured?: boolean };
        if (!data.configured) {
          setState("unconfigured");
          return;
        }
        if (Notification.permission === "denied") {
          setState("denied");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setState(sub ? "on" : "off");
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/push/subscribe");
      const data = (await res.json()) as { configured?: boolean; publicKey?: string };
      if (!data.configured || !data.publicKey) {
        setState("unconfigured");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        toast.error("Notifications are blocked in your browser settings.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.publicKey) as BufferSource,
      });
      const save = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!save.ok) throw new Error("Could not save subscription.");
      setState("on");
      toast.success("Push notifications on for this device.");
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not enable push notifications."));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => undefined);
        await sub.unsubscribe();
      }
      setState("off");
      toast.success("Push notifications off for this device.");
    } catch {
      toast.error("Could not turn off push notifications.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="h-9 w-9 bg-zinc-900 border border-zinc-850 rounded-xl flex items-center justify-center">
            {state === "on" ? (
              <BellRing className="h-4.5 w-4.5 text-[#82d0ad]" />
            ) : (
              <BellOff className="h-4.5 w-4.5 text-zinc-400" />
            )}
          </div>
          <div>
            <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Push on this device</h4>
            <p className="text-[9px] text-zinc-500 font-medium mt-0.5">
              {state === "loading" && "Checking…"}
              {state === "on" && "New expenses, settlements and reminders will ping this device."}
              {state === "off" && "Get pinged for new expenses, settlements and reminders."}
              {state === "unconfigured" && "Push is not set up on the server yet. In-app notifications still work."}
              {state === "unsupported" && "This browser does not support Web Push."}
              {state === "denied" && "Notifications are blocked — allow them in your browser settings."}
            </p>
          </div>
        </div>
        {(state === "off" || state === "on") && (
          <button
            type="button"
            disabled={busy}
            onClick={state === "on" ? disable : enable}
            className="h-9 px-3.5 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl text-[11px] cursor-pointer disabled:opacity-50 shrink-0"
          >
            {busy ? "…" : state === "on" ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      <p className="text-[9px] text-zinc-600 leading-relaxed">
        On iPhone, push only works after you install Rentify to your Home Screen (Share → Add to Home Screen).
      </p>
    </div>
  );
}
