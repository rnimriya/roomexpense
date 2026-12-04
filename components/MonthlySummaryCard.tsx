"use client";

import { Receipt, Wallet, ChevronDown } from "lucide-react";
import { formatCurrency } from "@/lib/format";

type SummaryExpense = {
  totalAmount: number;
  category: string;
  createdAt: string;
  participants: { userId: string; amountPaid: number; amountOwed: number }[];
};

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

  const currentMonth = expenses.filter((e) => new Date(e.createdAt) >= startOfCurrentMonth);
  const totalGroupSpend = currentMonth.reduce((sum, e) => sum + e.totalAmount, 0);
  const yourShare = currentMonth.reduce(
    (sum, e) => sum + (e.participants.find((p) => p.userId === currentUserId)?.amountOwed ?? 0),
    0
  );
  const youPaid = currentMonth.reduce(
    (sum, e) => sum + (e.participants.find((p) => p.userId === currentUserId)?.amountPaid ?? 0),
    0
  );

  const byCategory = new Map<string, number>();
  for (const e of currentMonth) {
    byCategory.set(e.category || "General", (byCategory.get(e.category || "General") ?? 0) + e.totalAmount);
  }
  const topCategories = Array.from(byCategory.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxCategory = topCategories[0]?.[1] ?? 0;

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-base font-bold text-zinc-100 tracking-tight">Monthly Summary</h2>
        <div className="flex items-center gap-1 bg-[#1e2021] border border-zinc-900 rounded-lg px-2.5 py-1 text-[9px] font-black text-zinc-400 uppercase tracking-widest select-none">
          {monthName} <ChevronDown className="h-3 w-3" />
        </div>
      </div>

      <div className="sum-grid grid grid-cols-2 gap-3.5">
        <div className="sum-tile bg-[#181a1b] border border-zinc-900 p-4.5 rounded-2xl flex flex-col justify-between h-32 text-left">
          <div className="flex items-center gap-1.5 text-[#82d0ad] text-xs font-bold uppercase tracking-wider">
            <Receipt className="h-4.5 w-4.5" /> Spending
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-bold block mb-0.5 uppercase tracking-widest">Total Spent</span>
            <span className="text-lg font-black text-white">{formatCurrency(totalGroupSpend, currency)}</span>
          </div>
        </div>

        {/* Light-theme-only tile (FinFlow mockup): hidden in dark */}
        <div className="sum-tile sum-tile-light bg-[#181a1b] border border-zinc-900 p-4.5 rounded-2xl flex-col justify-between h-32 text-left">
          <div className="flex items-center gap-1.5 text-[#82d0ad] text-xs font-bold uppercase tracking-wider">
            <Wallet className="h-4.5 w-4.5" /> You Paid
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-bold block mb-0.5 uppercase tracking-widest">Paid by you</span>
            <span className="text-lg font-black text-white">{formatCurrency(youPaid, currency)}</span>
          </div>
        </div>

        <div className="sum-tile bg-[#181a1b] border border-zinc-900 p-4.5 rounded-2xl flex flex-col justify-between h-32 text-left">
          <div className="flex items-center gap-1.5 text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Wallet className="h-4.5 w-4.5" /> Your Share
          </div>
          <div>
            <span className="text-[10px] text-zinc-550 font-bold block mb-0.5 uppercase tracking-widest">You Owe Share</span>
            <span className="text-lg font-black text-white">{formatCurrency(yourShare, currency)}</span>
          </div>
        </div>

        {/* Light-theme-only tile (FinFlow mockup): hidden in dark */}
        <div className="sum-tile sum-tile-light bg-[#181a1b] border border-zinc-900 p-4.5 rounded-2xl flex-col justify-between h-32 text-left">
          <div className="flex items-center gap-1.5 text-[#82d0ad] text-xs font-bold uppercase tracking-wider">
            <Receipt className="h-4.5 w-4.5" /> Expenses
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 font-bold block mb-0.5 uppercase tracking-widest">This month</span>
            <span className="text-lg font-black text-white">{currentMonth.length}</span>
          </div>
        </div>
      </div>

      {topCategories.length > 0 && (
        <div className="mt-3.5 bg-[#181a1b] border border-zinc-900 rounded-2xl p-4.5 text-left">
          <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-3">Top categories</p>
          <div className="space-y-2.5">
            {topCategories.map(([category, amount]) => (
              <div key={category}>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-zinc-300 font-semibold">{category}</span>
                  <span className="text-zinc-400 font-bold">{formatCurrency(amount, currency)}</span>
                </div>
                <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#82d0ad] rounded-full"
                    style={{ width: `${maxCategory > 0 ? Math.round((amount / maxCategory) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
