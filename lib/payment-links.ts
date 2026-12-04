/**
 * Settle-up deep links for payment apps (pure builders, unit-testable).
 * Venmo/Cash App support amount-prefilled links; Zelle has no public deep
 * link (show copyable handle + amount); UPI uses the upi:// scheme.
 */

export function venmoLink(handle: string, amountCents: number, note = "Rentify settlement"): string | null {
  const h = (handle || "").trim().replace(/^@/, "");
  if (!h) return null;
  const amount = (amountCents / 100).toFixed(2);
  return `https://venmo.com/${encodeURIComponent(h)}?txn=pay&amount=${amount}&note=${encodeURIComponent(note)}`;
}

export function cashAppLink(cashtag: string, amountCents: number): string | null {
  const tag = (cashtag || "").trim().replace(/^\$/, "");
  if (!tag) return null;
  const amount = (amountCents / 100).toFixed(2);
  return `https://cash.app/$${encodeURIComponent(tag)}/${amount}`;
}

export function upiLink(upiId: string, amountCents: number, note = "Rentify settlement"): string | null {
  const id = (upiId || "").trim();
  if (!id || !id.includes("@")) return null;
  const amount = (amountCents / 100).toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(id)}&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`;
}

/** Zelle has no deep link: return the copyable handle + amount text. */
export function zelleText(handle: string, amountCents: number): string | null {
  const h = (handle || "").trim();
  if (!h) return null;
  return `${h} — $${(amountCents / 100).toFixed(2)}`;
}
