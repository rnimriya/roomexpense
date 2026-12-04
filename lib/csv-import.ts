/**
 * CSV expense import parser (pure, unit-testable).
 * Accepts Splitwise-style exports and generic CSVs. Header aliases are
 * matched case-insensitively; rows that cannot be mapped are reported,
 * never silently dropped or invented.
 */

export type ImportRow = {
  line: number;
  date: string | null;
  description: string;
  amountCents: number;
  payerName: string | null;
  participantNames: string[]; // empty = all apartment members
};

export type ImportParseResult = {
  rows: ImportRow[];
  skipped: { line: number; reason: string }[];
  headers: string[];
};

const ALIASES: Record<string, string[]> = {
  date: ["date", "expense date", "created", "created at"],
  description: ["description", "name", "title", "expense", "note", "notes"],
  amount: ["amount", "cost", "total", "total amount", "price", "value"],
  payer: ["payer", "paid by", "paidby", "creator", "who paid"],
  participants: ["participants", "split between", "split with", "members", "shared with"],
};

/** Minimal RFC-4180-ish CSV tokenizer (quotes, escaped quotes, commas). */
export function tokenizeCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function parseAmountToCents(raw: string): number | null {
  const cleaned = raw.replace(/[$€£,\s]/g, "");
  const value = parseFloat(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

export function parseExpenseCsv(text: string): ImportParseResult {
  const table = tokenizeCsv(text);
  if (table.length === 0) {
    return { rows: [], skipped: [{ line: 1, reason: "File is empty." }], headers: [] };
  }
  const headers = table[0].map((h) => h.trim());
  const lower = headers.map((h) => h.toLowerCase());
  const col = (key: string) => {
    for (const alias of ALIASES[key]) {
      const idx = lower.indexOf(alias);
      if (idx >= 0) return idx;
    }
    return -1;
  };
  const dateCol = col("date");
  const descCol = col("description");
  const amountCol = col("amount");
  const payerCol = col("payer");
  const partCol = col("participants");

  const rows: ImportRow[] = [];
  const skipped: { line: number; reason: string }[] = [];

  if (descCol < 0 || amountCol < 0) {
    return {
      rows: [],
      skipped: [
        {
          line: 1,
          reason: `Could not find Description/Amount columns. Headers seen: ${headers.join(", ") || "(none)"}`,
        },
      ],
      headers,
    };
  }

  for (let i = 1; i < table.length; i++) {
    const cells = table[i];
    const line = i + 1;
    const description = (cells[descCol] || "").trim();
    const amountCents = parseAmountToCents(cells[amountCol] || "");
    if (!description) {
      skipped.push({ line, reason: "Missing description." });
      continue;
    }
    if (amountCents === null) {
      skipped.push({ line, reason: `Unreadable amount "${cells[amountCol] || ""}".` });
      continue;
    }
    const participantNames =
      partCol >= 0
        ? (cells[partCol] || "")
            .split(/[;|,&]|\s+and\s+/i)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    rows.push({
      line,
      date: dateCol >= 0 ? (cells[dateCol] || "").trim() || null : null,
      description: description.slice(0, 200),
      amountCents,
      payerName: payerCol >= 0 ? (cells[payerCol] || "").trim() || null : null,
      participantNames,
    });
  }

  return { rows, skipped, headers };
}
