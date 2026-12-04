"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Upload, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { parseExpenseCsv, type ImportRow } from "@/lib/csv-import";
import { importExpensesAction } from "@/app/actions";
import { PaywallUpgradeModal } from "@/components/PaywallUpgradeModal";
import { actionErrorMessage } from "@/lib/action-error";

export default function ImportPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [skipped, setSkipped] = useState<{ line: number; reason: string }[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [result, setResult] = useState<{ imported: number; failed: { description: string; reason: string }[] } | null>(null);

  const handleFile = async (file: File) => {
    const text = await file.text();
    const parsed = parseExpenseCsv(text);
    setRows(parsed.rows);
    setSkipped(parsed.skipped);
    setFileName(file.name);
    setResult(null);
    if (parsed.rows.length === 0) {
      toast.error("No importable rows found in that file.");
    }
  };

  const handleImport = async () => {
    setBusy(true);
    try {
      const res = await importExpensesAction(
        rows.map((r) => ({
          description: r.description,
          amountCents: r.amountCents,
          payerName: r.payerName,
          participantNames: r.participantNames,
          date: r.date,
        }))
      );
      setResult(res);
      if (res.imported > 0) toast.success(`Imported ${res.imported} expenses.`);
      router.refresh();
    } catch (err: any) {
      if (err.message?.includes("PREMIUM_REQUIRED")) setUpgradeOpen(true);
      else toast.error(actionErrorMessage(err, "Import failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide">Import Expenses</span>
        <span className="text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider text-[#82d0ad] bg-[#82d0ad]/10 border border-[#82d0ad]/20">
          Premium
        </span>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-5 text-left overflow-y-auto">
        <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-3">
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Upload a CSV export from Splitwise or a spreadsheet with <b className="text-zinc-200">Date, Description,
            Amount</b> columns (optional: <b className="text-zinc-200">Paid by</b>, <b className="text-zinc-200">Participants</b>).
            Names must match your roommates&apos; names or emails. Imported expenses split equally among the
            listed participants (or everyone, if none are listed).
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full h-12 bg-zinc-900 border border-dashed border-zinc-700 hover:border-[#82d0ad]/50 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            <Upload className="h-4.5 w-4.5 text-[#82d0ad]" />
            {fileName ? `Selected: ${fileName}` : "Choose CSV file"}
          </button>
        </div>

        {skipped.length > 0 && (
          <div className="bg-orange-500/5 border border-orange-500/30 rounded-[20px] p-3 space-y-1.5">
            <p className="text-xs font-black text-orange-300">{skipped.length} row(s) could not be read</p>
            {skipped.slice(0, 8).map((s) => (
              <p key={s.line} className="text-[10px] text-zinc-400">
                Line {s.line}: {s.reason}
              </p>
            ))}
          </div>
        )}

        {rows.length > 0 && !result && (
          <div className="space-y-3">
            <h3 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
              Preview — {rows.length} expense{rows.length === 1 ? "" : "s"}
            </h3>
            <div className="space-y-2 max-h-[40vh] overflow-y-auto">
              {rows.slice(0, 50).map((r) => (
                <div key={r.line} className="flex justify-between items-center bg-[#181a1b] border border-zinc-900 rounded-xl px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-150 truncate">{r.description}</p>
                    <p className="text-[9px] text-zinc-550">
                      {r.date || "No date"}
                      {r.payerName ? ` • paid by ${r.payerName}` : ""}
                      {r.participantNames.length ? ` • split: ${r.participantNames.join(", ")}` : " • split: everyone"}
                    </p>
                  </div>
                  <span className="font-black text-[#82d0ad] shrink-0 ml-3">${(r.amountCents / 100).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={handleImport}
              disabled={busy}
              className="w-full h-12 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 font-black rounded-xl text-sm cursor-pointer disabled:opacity-50"
            >
              {busy ? "Importing…" : `Import ${rows.length} expenses`}
            </button>
          </div>
        )}

        {result && (
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-2">
            <p className="text-sm font-black text-white">Imported {result.imported} expenses</p>
            {result.failed.length > 0 && (
              <>
                <p className="text-xs font-bold text-orange-300">{result.failed.length} row(s) failed:</p>
                {result.failed.slice(0, 10).map((f, i) => (
                  <p key={i} className="text-[10px] text-zinc-400">
                    “{f.description}” — {f.reason}
                  </p>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => router.push("/activity")}
              className="w-full h-11 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 font-black rounded-xl text-xs cursor-pointer mt-2"
            >
              View in Activity
            </button>
          </div>
        )}

        <p className="text-[9px] text-zinc-600 flex items-center gap-1">
          <Sparkles className="h-3 w-3" /> CSV import is a Premium feature ($4.99/month for the whole household).
        </p>
      </div>

      {upgradeOpen && (
        <PaywallUpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} onSuccess={() => router.refresh()} />
      )}
    </div>
  );
}
