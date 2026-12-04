// Pure receipt-text parser for the client-side OCR scan.
// Input: raw OCR text from Tesseract. Output: best-effort fields.
// Every field is optional — the UI only prefills what was confidently
// found and always asks the user to verify. Never invents values.

export type ParsedReceipt = {
  amountCents: number | null;
  title: string | null;
  dateISO: string | null; // yyyy-mm-dd
  category: string | null;
};

const MONEY_RE = /(\d{1,3}(?:,\d{3})*\.\d{2})/g;

function toCents(raw: string): number {
  return Math.round(parseFloat(raw.replace(/,/g, "")) * 100);
}

// Ignore absurd OCR amounts (misread barcodes/numbers) so a scan can never
// produce an amount that overflows the server-side Int column.
const MAX_SCAN_CENTS = 100_000_000; // $1,000,000

function parseAmount(text: string): number | null {
  const lines = text.split("\n");
  // Prefer an explicit total line (but not subtotal / tax-only lines).
  const totalLine = lines.find(
    (l) => /\b(grand\s+total|total|amount\s+due|balance\s+due|total\s+due)\b/i.test(l) && !/sub\s*-?\s*total/i.test(l) && MONEY_RE.test(l),
  );
  MONEY_RE.lastIndex = 0;
  if (totalLine) {
    const m = totalLine.match(MONEY_RE);
    if (m) {
      const v = toCents(m[m.length - 1]);
      if (v > 0 && v <= MAX_SCAN_CENTS) return v;
    }
  }
  const all = Array.from(text.matchAll(MONEY_RE))
    .map((m) => toCents(m[1]))
    .filter((v) => v > 0 && v <= MAX_SCAN_CENTS);
  if (all.length) return Math.max(...all);
  return null;
}

const SKIP_TITLE = /(receipt|welcome|thank|invoice|order\s*#|tel|phone|www\.|http|@|cashier|server|table|guest|date|time)/i;

function parseTitle(text: string): string | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 40);
  for (const line of lines.slice(0, 6)) {
    if (SKIP_TITLE.test(line)) continue;
    const letters = (line.match(/[A-Za-z]/g) || []).length;
    if (letters < 3) continue;
    // Skip address-like lines (start with a house number).
    if (/^\d+\s/.test(line)) continue;
    // Skip lines that are mostly digits/symbols.
    if (letters / line.length < 0.5) continue;
    const cleaned = line.replace(/[^A-Za-z0-9 &.'-]/g, "").replace(/\s+/g, " ").trim();
    if (cleaned.length < 3) continue;
    // Title-case ALL-CAPS merchant names for a nicer expense title.
    if (cleaned === cleaned.toUpperCase()) {
      return cleaned
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return cleaned;
  }
  return null;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function validDate(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 0 || m > 11 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) return null;
  const now = Date.now();
  // Receipts can't be from the future (allow 1 day of clock skew) or ancient.
  if (dt.getTime() > now + 24 * 3600 * 1000) return null;
  if (dt.getTime() < now - 5 * 365 * 24 * 3600 * 1000) return null;
  return dt.toISOString().slice(0, 10);
}

function parseDate(text: string): string | null {
  // yyyy-mm-dd
  let m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (m) {
    const v = validDate(+m[1], +m[2] - 1, +m[3]);
    if (v) return v;
  }
  // mm/dd/yyyy or mm-dd-yyyy (US receipts)
  m = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (m) {
    const v = validDate(+m[3], +m[1] - 1, +m[2]);
    if (v) return v;
    // Fall back to dd/mm if month-first is impossible.
    const v2 = validDate(+m[3], +m[2] - 1, +m[1]);
    if (v2) return v2;
  }
  // mm/dd/yy
  m = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2})\b/);
  if (m) {
    const v = validDate(2000 + +m[3], +m[1] - 1, +m[2]);
    if (v) return v;
  }
  // Mon dd, yyyy  /  dd Mon yyyy
  m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i);
  if (m) {
    const v = validDate(+m[3], MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2]);
    if (v) return v;
  }
  m = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})\b/i);
  if (m) {
    const v = validDate(+m[3], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]);
    if (v) return v;
  }
  return null;
}

const CATEGORY_HINTS: [RegExp, string][] = [
  [/(walmart|target|costco|kroger|whole foods|trader joe|safeway|aldi|grocery|market|supermarket)/i, "Groceries"],
  [/(restaurant|cafe|coffee|starbucks|mcdonald|burger|pizza|diner|kitchen|grill|taco|sushi|bakery)/i, "Food"],
  [/(electric|utility|utilities|water bill|gas bill|power|energy)/i, "Utilities"],
  [/(internet|broadband|comcast|xfinity|spectrum|verizon|at&t|t-mobile|wifi)/i, "Internet"],
  [/(uber|lyft|shell|chevron|gas station|fuel|parking|transit|metro)/i, "Transport"],
  [/(clean|laundry|maid)/i, "Cleaning"],
  [/(rent|leasing|apartments)/i, "Rent"],
];

function parseCategory(title: string | null, text: string): string | null {
  const hay = `${title ?? ""}\n${text.slice(0, 300)}`;
  for (const [re, cat] of CATEGORY_HINTS) {
    if (re.test(hay)) return cat;
  }
  return null;
}

/** Parse a standalone date string (CSV cells etc.) to yyyy-mm-dd, or null. */
export function parseDateToISO(text: string): string | null {
  return parseDate(text);
}

export function parseReceiptText(text: string): ParsedReceipt {
  const title = parseTitle(text);
  return {
    amountCents: parseAmount(text),
    title,
    dateISO: parseDate(text),
    category: parseCategory(title, text),
  };
}
