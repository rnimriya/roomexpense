/** Format cents as currency. Amounts are stored in cents everywhere. */
export function formatCurrency(cents: number, currency: string = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(Math.abs(cents) / 100);
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(Math.abs(cents) / 100);
  }
}

export const SUPPORTED_CURRENCIES = ["USD", "INR", "EUR", "GBP", "AED", "AUD", "CAD"] as const;

/** Currency symbol for common codes (falls back to the code itself). */
export function currencySymbol(currency: string = "USD"): string {
  const symbols: Record<string, string> = {
    USD: "$", INR: "₹", EUR: "€", GBP: "£", AED: "د.إ", AUD: "A$", CAD: "C$", SGD: "S$",
  };
  return symbols[(currency || "USD").toUpperCase()] ?? (currency || "USD").toUpperCase() + " ";
}
