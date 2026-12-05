"use client";

import { ChevronDown } from "lucide-react";
import { formatCurrency } from "@/lib/format";

type SummaryExpense = {
  totalAmount: number;
  category: string;
  createdAt: string;
  participants: { userId: string; amountPaid: number; amountOwed: number }[];
};

// v0 segmented-bar palette via CSS vars (globals.css): mint shades in
// dark/light, greys in the Basic (B&W) theme.
const BAR_COLORS = ["var(--bar-1)", "var(--bar-2)", "var(--bar-3)", "var(--bar-4)", "var(--bar-5)"];

export function MonthlySummaryCard({
  expenses,
  currentUserId,
  currency = "USD",
}: {
  expenses: SummaryExpense[];
  currentUserId: string;
  currency?: string;
}) {
  const now = new Date();
  const monthName = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  // Upper bound added (audit F-5): future-dated expenses must not count
  // into "this month".
  const currentMonth = expenses.filter((e) => {
    const d = new Date(e.createdAt);
    return d >= startOfCurrentMonth && d < startOfNextMonth;
  });
  const prevMonth = expenses.filter((e) => {
    const d = new Date(e.createdAt);
    return d >= startOfPrevMonth && d < startOfCurrentMonth;
  });
  const totalGroupSpend = currentMonth.reduce((sum, e) => sum + e.totalAmount, 0);
  const yourShare = currentMonth.reduce(
    (sum, e) => sum + (e.participants.find((p) => p.userId === currentUserId)?.amountOwed ?? 0),
    0
  );
  const prevGroupSpend = prevMonth.reduce((sum, e) => sum + e.totalAmount, 0);
  const prevYourShare = prevMonth.reduce(
    (sum, e) => sum + (e.participants.find((p) => p.userId === currentUserId)?.amountOwed ?? 0),
    0
  );

  // v0-style delta line (real month-over-month; spend down = mint, up = v0 red)
  const deltaLine = (current: number, prev: number) => {
    if (prev <= 0) return null;
    const pct = ((current - prev) / prev) * 100;
    const down = pct < 0;
    return (
      <span className={`text-[9px] font-bold block mt-1 whitespace-nowrap ${down ? "text-[#82d0ad]" : "text-[#ef9a86]"}`}>
        {down ? "↓" : "↑"} {Math.abs(pct).toFixed(1)}%
      </span>
    );
  };
  const countDelta = currentMonth.length - prevMonth.length;

  const byCategory = new Map<string, number>();
  for (const e of currentMonth) {
    byCategory.set(e.category || "General", (byCategory.get(e.category || "General") ?? 0) + e.totalAmount);
  }
  const topCategories = Array.from(byCategory.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const otherTotal = Array.from(byCategory.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(4)
    .reduce((sum, [, v]) => sum + v, 0);
  const barEntries: [string, number][] = otherTotal > 0 ? [...topCategories, ["Other", otherTotal]] : topCategories;

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-base font-bold text-zinc-100 tracking-tight">Monthly Summary</h2>
        <div className="flex items-center gap-1 bg-[#1e2021] border border-zinc-900 rounded-lg px-2.5 py-1 text-[9px] font-black text-zinc-400 uppercase tracking-widest select-none">
          {monthName} <ChevronDown className="h-3 w-3" />
        </div>
      </div>

      {/* 3 stat tiles (v0 pattern) */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#181a1b] border border-zinc-900 p-3.5 rounded-[22px] text-left">
          <span className="text-[9px] text-zinc-500 font-bold block uppercase tracking-[0.12em] whitespace-nowrap">Household</span>
          <span className="text-[15px] font-black text-white block mt-1.5 whitespace-nowrap">{formatCurrency(totalGroupSpend, currency)}</span>
          {deltaLine(totalGroupSpend, prevGroupSpend)}
        </div>
        <div className="bg-[#181a1b] border border-zinc-900 p-3.5 rounded-[22px] text-left">
          <span className="text-[9px] text-zinc-500 font-bold block uppercase tracking-[0.12em] whitespace-nowrap">Your share</span>
          <span className="text-[15px] font-black text-white block mt-1.5 whitespace-nowrap">{formatCurrency(yourShare, currency)}</span>
          {deltaLine(yourShare, prevYourShare)}
        </div>
        <div className="bg-[#181a1b] border border-zinc-900 p-3.5 rounded-[22px] text-left">
          <span className="text-[9px] text-zinc-500 font-bold block uppercase tracking-[0.12em] whitespace-nowrap">Expenses</span>
          <span className="text-[15px] font-black text-white block mt-1.5 whitespace-nowrap">{currentMonth.length}</span>
          {prevMonth.length > 0 && (
            <span className="text-[9px] font-bold block mt-1 text-zinc-500 whitespace-nowrap">
              {countDelta >= 0 ? "+" : ""}{countDelta} vs last mo
            </span>
          )}
        </div>
      </div>

      {barEntries.length > 0 && totalGroupSpend > 0 && (
        <div className="mt-2.5 bg-[#181a1b] border border-zinc-900 rounded-[22px] p-3 text-left">
          <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-3">Category breakdown</p>
          {/* Segmented bar */}
          <div className="flex h-2.5 rounded-full overflow-hidden gap-[3px]">
            {barEntries.map(([category, amount], i) => (
              <i
                key={category}
                className="block rounded-full"
                style={{
                  width: `${Math.max(3, Math.round((amount / totalGroupSpend) * 100))}%`,
                  backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                }}
              />
            ))}
          </div>
          {/* Legend */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3.5">
            {barEntries.map(([category, amount], i) => (
              <div key={category} className="flex items-center gap-1.5 text-[11px]">
                <i className="w-2 h-2 rounded-[3px] block shrink-0" style={{ backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                <span className="text-zinc-300 font-semibold truncate">{category}</span>
                <b className="ml-auto text-zinc-200 font-extrabold">{formatCurrency(amount, currency)}</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
