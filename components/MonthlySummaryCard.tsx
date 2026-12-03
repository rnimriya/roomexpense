"use client";

import { formatCurrency } from "@/lib/format";

type SummaryExpense = {
  totalAmount: number;
  category: string;
  createdAt: string;
  participants: { userId: string; amountPaid: number; amountOwed: number }[];
};

const SEGMENT_COLORS = ["#5eead4", "#38bdf8", "#a78bfa", "#fb7185"];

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
  const monthName = now.toLocaleDateString("en-US", { month: "long" });
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const currentMonth = expenses.filter((e) => new Date(e.createdAt) >= startOfCurrentMonth);
  const totalGroupSpend = currentMonth.reduce((sum, e) => sum + e.totalAmount, 0);
  const yourShare = currentMonth.reduce(
    (sum, e) => sum + (e.participants.find((p) => p.userId === currentUserId)?.amountOwed ?? 0),
    0
  );

  const byCategory = new Map<string, number>();
  for (const e of currentMonth) {
    byCategory.set(e.category || "General", (byCategory.get(e.category || "General") ?? 0) + e.totalAmount);
  }
  const sortedCategories = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  const topCategories = sortedCategories.slice(0, 3);
  const otherTotal = sortedCategories.slice(3).reduce((sum, [, amount]) => sum + amount, 0);
  const segments = otherTotal > 0 ? [...topCategories, ["Other", otherTotal] as [string, number]] : topCategories;

  return (
    <section className="rounded-[22px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] p-[26px] backdrop-blur-[10px]">
      <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8b96a3]">
        {monthName} Summary
      </div>
      <div className="mt-3 mb-0.5 text-[33px] font-extrabold tracking-[-0.03em] text-[#f2f5f7]">
        {formatCurrency(totalGroupSpend, currency)}
      </div>
      <div className="text-xs font-semibold text-[#8b96a3]">Total apartment spending this month</div>

      <div className="mt-5 mb-2.5 flex h-[9px] overflow-hidden rounded-full bg-[rgba(255,255,255,0.08)]">
        {totalGroupSpend > 0 &&
          segments.map(([category, amount], i) => (
            <i
              key={category}
              className="block h-full"
              style={{
                width: `${(amount / totalGroupSpend) * 100}%`,
                background: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
              }}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] font-bold text-[#8b96a3]">
        {segments.map(([category, amount], i) => (
          <span key={category}>
            <i
              className="mr-[5px] inline-block h-2 w-2 rounded-[3px]"
              style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
            />
            {category} {formatCurrency(amount, currency)}
          </span>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[13px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.02)] px-3.5 py-3">
          <small className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b96a3]">Your share</small>
          <b className="mt-1 block text-base text-[#f2f5f7]">{formatCurrency(yourShare, currency)}</b>
        </div>
        <div className="rounded-[13px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.02)] px-3.5 py-3">
          <small className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8b96a3]">Expenses</small>
          <b className="mt-1 block text-base text-[#f2f5f7]">{currentMonth.length} this month</b>
        </div>
      </div>
    </section>
  );
}
