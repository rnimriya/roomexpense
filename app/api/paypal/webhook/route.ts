import { NextResponse } from "next/server";
import { getPayPalOrder, verifyPayPalWebhookSignature } from "@/lib/paypal";
import { applyPaidPlan } from "@/lib/payments";

export async function POST(req: Request) {
  if (!process.env.PAYPAL_WEBHOOK_ID) {
    return NextResponse.json(
      { error: "PayPal webhook is not configured (PAYPAL_WEBHOOK_ID unset)." },
      { status: 501 }
    );
  }

  const rawBody = await req.text();
  const verified = await verifyPayPalWebhookSignature(
    {
      "paypal-auth-algo": req.headers.get("paypal-auth-algo"),
      "paypal-cert-url": req.headers.get("paypal-cert-url"),
      "paypal-transmission-id": req.headers.get("paypal-transmission-id"),
      "paypal-transmission-sig": req.headers.get("paypal-transmission-sig"),
      "paypal-transmission-time": req.headers.get("paypal-transmission-time"),
    },
    rawBody
  );
  if (!verified) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: {
    event_type?: string;
    resource?: {
      status?: string;
      amount?: { value: string; currency_code: string };
      supplementary_data?: { related_ids?: { order_id?: string } };
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (event.event_type === "PAYMENT.CAPTURE.COMPLETED" && event.resource?.status === "COMPLETED") {
    const orderId = event.resource.supplementary_data?.related_ids?.order_id;
    if (orderId) {
      try {
        const order = await getPayPalOrder(orderId);
        const unit = order.purchase_units?.[0];
        const [apartmentId, plan, userId] = (unit?.custom_id || "").split(":");
        const amount = event.resource.amount;
        if (apartmentId && plan && userId && amount) {
          await applyPaidPlan({
            apartmentId,
            userId,
            plan,
            providerOrderId: orderId,
            amountCents: Math.round(parseFloat(amount.value) * 100),
            currency: amount.currency_code,
          });
        }
      } catch (err) {
        console.error("PayPal webhook apply failed:", err instanceof Error ? err.message : err);
      }
    }
  }

  return NextResponse.json({ received: true });
}
