import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getUserMembership } from "@/lib/authz";
import { formatCurrency } from "@/lib/format";
import { ReportActions } from "./ReportActions";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const membership = await getUserMembership(currentUserId);
  if (!membership) redirect("/apartment/new");
  const apartment = membership.apartment;
  const currency = apartment.currency || "USD";

  const { month: monthParam } = await searchParams;
  const now = new Date();
  const match = /^(\d{4})-(\d{2})$/.exec(monthParam || "");
  const year = match ? parseInt(match[1], 10) : now.getFullYear();
  const month = match ? parseInt(match[2], 10) - 1 : now.getMonth();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 1);
  const monthLabel = start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  const expenses = await prisma.expense.findMany({
    where: {
      apartmentId: apartment.id,
      isDeleted: false,
      OR: [
        { expenseDate: { gte: start, lt: end } },
        { expenseDate: null, createdAt: { gte: start, lt: end } },
      ],
    },
    include: { creator: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const settlements = await prisma.settlement.findMany({
    where: { apartmentId: apartment.id, createdAt: { gte: start, lt: end } },
  });

  const total = expenses.reduce((a, e) => a + e.totalAmount, 0);
  const byCategory = new Map<string, number>();
  for (const e of expenses) {
    byCategory.set(e.category, (byCategory.get(e.category) || 0) + e.totalAmount);
  }
  const categories = Array.from(byCategory.entries())
    .map(([name, cents]) => ({ name, cents }))
    .sort((a, b) => b.cents - a.cents);
  const maxCat = categories[0]?.cents || 1;
  const settledTotal = settlements.reduce((a, s) => a + s.amount, 0);

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24 print:bg-white print:text-black">
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0 print:hidden">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide">Monthly Report</span>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-6 text-left overflow-y-auto print:overflow-visible">
        <div className="flex items-center justify-between print:hidden">
          <Link
            href={`/reports?month=${fmt(prev)}`}
            className="h-9 px-3 bg-zinc-900 border border-zinc-850 rounded-xl text-xs font-bold text-zinc-300 flex items-center"
          >
            ← Prev
          </Link>
          <span className="text-sm font-black text-white">{monthLabel}</span>
          <Link
            href={`/reports?month=${fmt(next)}`}
            className="h-9 px-3 bg-zinc-900 border border-zinc-850 rounded-xl text-xs font-bold text-zinc-300 flex items-center"
          >
            Next →
          </Link>
        </div>

        <h1 className="hidden print:block text-xl font-black">
          {apartment.name} — {monthLabel}
        </h1>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-3 print:border-zinc-300">
            <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Total spent</p>
            <p className="text-base font-black text-white mt-1 print:text-black">{formatCurrency(total, currency)}</p>
          </div>
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-3 print:border-zinc-300">
            <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Expenses</p>
            <p className="text-base font-black text-white mt-1 print:text-black">{expenses.length}</p>
          </div>
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-3 print:border-zinc-300">
            <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Settled</p>
            <p className="text-base font-black text-[#82d0ad] mt-1">{formatCurrency(settledTotal, currency)}</p>
          </div>
        </div>

        <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-3 print:border-zinc-300">
          <h3 className="font-black text-white text-sm print:text-black">By category</h3>
          {categories.length === 0 ? (
            <p className="text-[11px] text-zinc-500">No expenses this month.</p>
          ) : (
            categories.map((c) => (
              <div key={c.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-zinc-200 print:text-black">{c.name}</span>
                  <span className="font-black text-[#82d0ad]">
                    {formatCurrency(c.cents, currency)}
                    <span className="text-zinc-500 font-medium"> ({total ? Math.round((c.cents / total) * 100) : 0}%)</span>
                  </span>
                </div>
                <div className="h-2.5 bg-zinc-900 rounded-full overflow-hidden print:bg-zinc-200">
                  <div
                    className="h-full bg-[#82d0ad] rounded-full"
                    style={{ width: `${Math.max(2, (c.cents / maxCat) * 100)}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <ReportActions
          monthLabel={monthLabel}
          rows={expenses.map((e) => ({
            date: (e.expenseDate ?? e.createdAt).toISOString().slice(0, 10),
            description: e.description,
            category: e.category,
            payer: e.creator.name || "Roommate",
            amount: (e.totalAmount / 100).toFixed(2),
          }))}
        />

        <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-2 print:border-zinc-300">
          <h3 className="font-black text-white text-sm print:text-black">All expenses</h3>
          {expenses.length === 0 ? (
            <p className="text-[11px] text-zinc-500">Nothing recorded this month.</p>
          ) : (
            expenses.map((e) => (
              <div key={e.id} className="flex justify-between items-center text-xs py-1.5 border-b border-zinc-900/60 last:border-0 print:border-zinc-200">
                <div className="min-w-0">
                  <p className="font-bold text-zinc-150 truncate print:text-black">{e.description}</p>
                  <p className="text-[9px] text-zinc-550">
                    {(e.expenseDate ?? e.createdAt).toLocaleDateString("en-US")} • {e.category} • paid by {e.creator.name || "Roommate"}
                  </p>
                </div>
                <span className="font-black text-zinc-100 print:text-black shrink-0 ml-3">
                  {formatCurrency(e.totalAmount, currency)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
