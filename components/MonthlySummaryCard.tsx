"use client";

import { formatCurrency } from "@/lib/format";

type SummaryExpense = {
  totalAmount: number;
  category: string;
  createdAt: string;
  participants: { userId: string; amountPaid: number; amountOwed: number }[];
};

const SEGMENT_COLORS = ["#82d0ad", "#71bda0", "#3f3f46", "#27272a"];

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

  const byCategory = new Map<string, number>();
  for (const e of currentMonth) {
    byCategory.set(e.category || "General", (byCategory.get(e.category || "General") ?? 0) + e.totalAmount);
  }
  const topCategories = Array.from(byCategory.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <div className="bg-[#181a1b] border border-zinc-800 rounded-2xl p-5 text-left">
      <h3 className="text-[15px] font-extrabold mb-3.5">{monthName.replace(/ \d{4}$/, "")} Summary</h3>
      <div className="text-[28px] font-extrabold text-zinc-50 leading-[1.1]">
        {formatCurrency(totalGroupSpend, currency)}
      </div>

      {topCategories.length > 0 && (
        <>
          <div className="flex h-2 bg-zinc-800 rounded-full overflow-hidden mt-2.5 mb-1">
            {topCategories.map(([category, amount], idx) => (
              <div
                key={category}
                className="h-full"
                style={{
                  width: `${totalGroupSpend > 0 ? (amount / totalGroupSpend) * 100 : 0}%`,
                  backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
                }}
              />
            ))}
          </div>
          <div>
            {topCategories.map(([category, amount]) => (
              <div key={category} className="flex justify-between text-[13px] py-[7px] text-zinc-300">
                <span>{category}</span>
                <b className="text-zinc-50">{formatCurrency(amount, currency)}</b>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="flex justify-between text-[13px] py-[7px] mt-1 border-t border-zinc-800 text-zinc-400">
        <span>Your share</span>
        <b className="text-zinc-50">{formatCurrency(yourShare, currency)}</b>
      </div>
    </div>
  );
}
