/**
 * PayPal Orders API v2 client (server-only).
 * Uses plain fetch + OAuth client-credentials; no extra SDK dependency.
 * Secrets come from env: PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET.
 * PAYPAL_ENV: "sandbox" (default) | "live".
 */

const PAYPAL_ENV = (process.env.PAYPAL_ENV || "sandbox").toLowerCase();
const API_BASE =
  PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export function paypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("PayPal is not configured (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET missing).");
  }
  const res = await fetch(`${API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    throw new Error(`PayPal auth failed (${res.status}).`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function paypalFetch(path: string, init: RequestInit): Promise<Response> {
  const token = await getAccessToken();
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
}

export type PayPalOrder = {
  id: string;
  status: string;
  purchase_units?: {
    custom_id?: string;
    amount?: { value: string; currency_code: string };
    payments?: {
      captures?: { id: string; status: string; amount: { value: string; currency_code: string } }[];
    };
  }[];
};

/** Create a one-time PayPal order for `amountCents`. customId ties the order to our records. */
export async function createPayPalOrder(
  amountCents: number,
  currency: string,
  customId: string,
  description: string
): Promise<PayPalOrder> {
  const res = await paypalFetch("/v2/checkout/orders", {
    method: "POST",
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: customId,
          description,
          amount: { currency_code: currency, value: (amountCents / 100).toFixed(2) },
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`PayPal create-order failed (${res.status}).`);
  }
  return (await res.json()) as PayPalOrder;
}

export async function getPayPalOrder(orderId: string): Promise<PayPalOrder> {
  const res = await paypalFetch(`/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
  });
  if (!res.ok) {
    throw new Error(`PayPal get-order failed (${res.status}).`);
  }
  return (await res.json()) as PayPalOrder;
}

export async function capturePayPalOrder(orderId: string): Promise<PayPalOrder> {
  const res = await paypalFetch(`/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: "POST",
    body: "{}",
  });
  if (!res.ok) {
    throw new Error(`PayPal capture failed (${res.status}).`);
  }
  return (await res.json()) as PayPalOrder;
}

/** Verify a webhook event signature via PayPal's verify-webhook-signature API. */
export async function verifyPayPalWebhookSignature(
  headers: Record<string, string | null>,
  rawBody: string
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;
  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return false;
  }
  const res = await paypalFetch("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({
      auth_algo: headers["paypal-auth-algo"],
      cert_url: headers["paypal-cert-url"],
      transmission_id: headers["paypal-transmission-id"],
      transmission_sig: headers["paypal-transmission-sig"],
      transmission_time: headers["paypal-transmission-time"],
      webhook_id: webhookId,
      webhook_event: event,
    }),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { verification_status?: string };
  return data.verification_status === "SUCCESS";
}
