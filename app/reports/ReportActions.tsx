"use client";

import { Download, Printer } from "lucide-react";

type Row = { date: string; description: string; category: string; payer: string; amount: string };

export function ReportActions({ monthLabel, rows }: { monthLabel: string; rows: Row[] }) {
  const downloadCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      ["Date", "Description", "Category", "Paid by", "Amount"].join(","),
      ...rows.map((r) => [r.date, esc(r.description), esc(r.category), esc(r.payer), r.amount].join(",")),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rentify-report-${monthLabel.replace(/\s+/g, "-").toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex gap-2 print:hidden">
      <button
        type="button"
        onClick={downloadCsv}
        className="flex-1 h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs cursor-pointer"
      >
        <Download className="h-4 w-4 text-[#82d0ad]" /> Download CSV
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="flex-1 h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl flex items-center justify-center gap-1.5 text-xs cursor-pointer"
      >
        <Printer className="h-4 w-4 text-[#82d0ad]" /> Print / Save PDF
      </button>
    </div>
  );
}
