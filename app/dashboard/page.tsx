import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MonthlySummaryCard } from "@/components/MonthlySummaryCard";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { NotificationsBell } from "@/components/NotificationsBell";
import { NudgeButton } from "@/components/NudgeButton";
import { Plus, ArrowUpRight, ArrowDownLeft, Receipt, TrendingUp, Home, ShoppingCart, Zap, Wifi, Sparkles, Utensils, Car, Clapperboard } from "lucide-react";
import { getUserMembership, ensureApartmentAdmin } from "@/lib/authz";
import { getApartmentBalances } from "@/lib/balances";
import { formatCurrency } from "@/lib/format";
import { lazyTriggerRecurringExpenses, lazyTriggerMonthlySummaryEmail } from "@/app/actions";
import { after } from "next/server";

const CATEGORY_ICONS: Record<string, typeof Receipt> = {
  Rent: Home,
  Groceries: ShoppingCart,
  Utilities: Zap,
  Internet: Wifi,
  Cleaning: Sparkles,
  Food: Utensils,
  Transport: Car,
  Entertainment: Clapperboard,
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const membership = await getUserMembership(currentUserId);
  if (!membership) redirect("/apartment/new");
  const apartment = membership.apartment;

  // Background maintenance (admin self-heal, recurring posts, monthly
  // summary) runs AFTER the response so it never blocks page load.
  after(async () => {
    await ensureApartmentAdmin(apartment.id).catch(() => undefined);
    await lazyTriggerRecurringExpenses().catch(() => undefined);
    await lazyTriggerMonthlySummaryEmail().catch(() => undefined);
  });

  // Month window for summary/MoM (audit F-1: the take:100 recent list
  // silently truncated Monthly Summary for busy apartments).
  const now = new Date();
  const startCurrent = new Date(now.getFullYear(), now.getMonth(), 1);
  const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [members, expenses, monthExpenses, balancesResult] = await Promise.all([
    prisma.apartmentMember.findMany({
      where: { apartmentId: apartment.id },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    prisma.expense.findMany({
      where: { apartmentId: apartment.id, isDeleted: false, isRecurring: false },
      include: {
        creator: { select: { id: true, name: true } },
        participants: { select: { userId: true, amountPaid: true, amountOwed: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    // Full current+previous month window (effective date = expenseDate
    // ?? createdAt) so summary numbers never truncate at 100 rows.
    prisma.expense.findMany({
      where: {
        apartmentId: apartment.id,
        isDeleted: false,
        isRecurring: false,
        OR: [
          { expenseDate: { gte: startPrev } },
          { expenseDate: null, createdAt: { gte: startPrev } },
        ],
      },
      select: {
        totalAmount: true,
        category: true,
        expenseDate: true,
        createdAt: true,
        participants: { select: { userId: true, amountPaid: true, amountOwed: true } },
      },
    }),
    getApartmentBalances(apartment.id),
  ]);

  const users = members.map((m) => m.user);
  const { netBalances, debts } = balancesResult;
  const netBalance = netBalances.get(currentUserId) ?? 0;
  const currency = apartment.currency;

  // Greeting (text only — headers never show the user's avatar)
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (session.user.name || "there").split(" ")[0];

  // Peer balances from simplified debts (positive share = they owe you).
  const roomiesToOwe = users
    .filter((u) => u.id !== currentUserId)
    .map((u) => {
      let share = 0;
      for (const d of debts) {
        if (d.debtor === u.id && d.creditor === currentUserId) share += d.amount;
        if (d.debtor === currentUserId && d.creditor === u.id) share -= d.amount;
      }
      return { user: u, share };
    })
    .filter((r) => Math.abs(r.share) > 0)
    .sort((a, b) => Math.abs(b.share) - Math.abs(a.share));
  const maxShare = roomiesToOwe.reduce((m, r) => Math.max(m, Math.abs(r.share)), 0);
  const oweCount = roomiesToOwe.filter((r) => r.share > 0).length;

  // Real month-over-month group spend change (from the full month
  // window query, not the take:100 recent list).
  const effDate = (e: (typeof monthExpenses)[number]) => e.expenseDate ?? e.createdAt;
  const currentMonthSpend = monthExpenses
    .filter((e) => effDate(e) >= startCurrent)
    .reduce((sum, e) => sum + e.totalAmount, 0);
  const prevMonthSpend = monthExpenses
    .filter((e) => effDate(e) >= startPrev && effDate(e) < startCurrent)
    .reduce((sum, e) => sum + e.totalAmount, 0);
  const trendText =
    prevMonthSpend > 0
      ? `${currentMonthSpend >= prevMonthSpend ? "Up" : "Down"} ${Math.abs(Math.round(((currentMonthSpend - prevMonthSpend) / prevMonthSpend) * 100))}% from last month`
      : "This month so far";

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      {/* Header — logo only */}
      <div className="pt-8 pb-4 px-3 sm:px-6 flex justify-between items-center bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-black tracking-wide text-white">
            <img src="/logo.webp" alt="Rentify" className="h-7 w-auto" />
          </h1>
        </div>
        <NotificationsBell />
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 py-6 sm:px-6 space-y-6 text-left">
          {/* Greeting */}
          <div className="-mb-[18px]">
            <p className="text-xs font-semibold text-zinc-500">{greeting},</p>
            <h2 className="text-[37px] font-extrabold text-zinc-100 tracking-tight">{firstName}</h2>
          </div>

          {/* Net balance hero (v0 pattern — dark gradient in both themes) */}
          <div className="v0-hero rounded-[26px] p-4 relative overflow-hidden shadow-xl">
            <div className="flex flex-col gap-4 relative z-10">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#9fb3ab] mb-1.5 whitespace-nowrap">
                    Your net balance
                  </p>
                  <h2 className="text-[32px] font-black text-[#eef3f1] tracking-tight leading-none whitespace-nowrap">
                    {netBalance < 0 ? "-" : "+"}{formatCurrency(netBalance, currency)}
                  </h2>
                </div>
                <div className={`flex items-center gap-1 text-[9px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider shrink-0 whitespace-nowrap ${
                  netBalance >= 0 ? 'bg-[#82d0ad]/15 text-[#82d0ad]' : 'bg-[#ef9a86]/10 text-[#ef9a86]'
                }`}>
                  <TrendingUp className={`h-3.5 w-3.5 ${netBalance >= 0 ? 'text-[#82d0ad]' : 'text-[#ef9a86]'}`} /> {trendText}
                </div>
              </div>
              <p className="text-[11px] font-semibold text-[#9fb3ab] whitespace-nowrap -mt-2">
                {netBalance > 0
                  ? `You're owed overall${oweCount > 0 ? ` across ${oweCount} roommate${oweCount === 1 ? "" : "s"}` : ""}`
                  : netBalance < 0
                    ? "You owe overall"
                    : "All settled up"}
              </p>

              {/* Per-roommate flows */}
              {roomiesToOwe.length > 0 && (
                <div className="space-y-2">
                  {roomiesToOwe.slice(0, 3).map(({ user: rUser, share }) => (
                    <div key={rUser.id} className="v0-flow flex items-center gap-2.5 px-3 py-2.5 rounded-[14px]">
                      <Avatar className="h-7 w-7 border border-[#2a3a34] overflow-hidden relative shrink-0">
                        <SafeAvatarImage src={rUser.image} alt={rUser.name || "Roommate"} />
                      </Avatar>
                      <span className="text-xs font-semibold text-[#e6edea] truncate">
                        {share > 0 ? `${rUser.name} owes you` : `You owe ${rUser.name}`}
                      </span>
                      <span className={`ml-auto text-xs font-extrabold ${share > 0 ? "text-[#82d0ad]" : "text-[#ef9a86]"}`}>
                        {formatCurrency(share, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2.5">
                <Link
                  href="/settle"
                  className="flex-1 h-11 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] rounded-[15px] flex items-center justify-center gap-1.5 text-xs font-bold transition-all"
                >
                  <ArrowDownLeft className="h-4 w-4" /> Settle up
                </Link>
                <Link
                  href="/expense/new"
                  className="flex-1 h-11 bg-white/10 hover:bg-white/15 rounded-[15px] flex items-center justify-center gap-1.5 text-[#eef3f1] text-xs font-bold transition-all"
                >
                  <ArrowUpRight className="h-4 w-4" /> Expense
                </Link>
              </div>
            </div>
          </div>

          {/* Monthly summary statistics (real numbers) */}
          <MonthlySummaryCard
            expenses={monthExpenses.map((e) => ({
              totalAmount: e.totalAmount,
              category: e.category,
              createdAt: (e.expenseDate ?? e.createdAt).toISOString(),
              participants: e.participants,
            }))}
            currentUserId={currentUserId}
            currency={currency}
          />

          {/* Roommate balances */}
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                roommate balances
              </h3>
              <Link href="/roommates" className="text-[10px] font-bold text-[#82d0ad] hover:underline">
                Manage
              </Link>
            </div>

            <div className="space-y-3">
              {roomiesToOwe.map(({ user: rUser, share }) => (
                <div
                  key={rUser.id}
                  className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-3 flex justify-between items-center gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <Avatar className="h-10 w-10 border border-zinc-800 overflow-hidden relative shrink-0">
                      <SafeAvatarImage src={rUser.image} alt={rUser.name || "Roommate"} />
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-extrabold text-zinc-150 text-sm leading-tight truncate">{rUser.name}</h4>
                      <p className="text-[10px] text-zinc-500 mt-0.5 font-medium">
                        {share > 0 ? "owes you" : "you owe"}
                      </p>
                      {/* Balance meter */}
                      <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden mt-2 max-w-[140px]">
                        <div
                          className={`h-full rounded-full ${share > 0 ? "bg-[#82d0ad]" : "bg-[#ef9a86]"}`}
                          style={{ width: `${maxShare > 0 ? Math.max(6, Math.round((Math.abs(share) / maxShare) * 100)) : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`text-base font-black tracking-tight ${
                      share > 0 ? 'text-[#82d0ad]' : 'text-[#ef9a86]'
                    }`}>
                      {formatCurrency(share, currency)}
                    </span>
                    {share > 0 && (
                      <NudgeButton senderId={currentUserId} recipientId={rUser.id} amountCents={share} />
                    )}
                  </div>
                </div>
              ))}

              {roomiesToOwe.length === 0 && (
                <div className="bg-[#181a1b] border border-zinc-900 border-dashed rounded-[22px] p-8 text-center text-zinc-500 flex flex-col items-center justify-center gap-3">
                  <div className="h-10 w-10 bg-[#82d0ad]/10 rounded-full flex items-center justify-center">
                    <Plus className="h-4 w-4 text-[#82d0ad]" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-300 text-xs uppercase tracking-wider">No active debts</h4>
                    <p className="text-[9px] text-zinc-550 mt-1">Everyone in the apartment is settled up!</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent expenses */}
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                recent expenses
              </h3>
              <Link
                href="/activity"
                className="text-[10px] font-bold text-[#82d0ad] hover:underline"
              >
                See all
              </Link>
            </div>

            <div className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-1.5">
              {expenses.slice(0, 4).map((exp, idx) => {
                const CatIcon = CATEGORY_ICONS[exp.category] ?? Receipt;
                const mine = exp.participants.find((p) => p.userId === currentUserId);
                const delta = mine ? mine.amountPaid - mine.amountOwed : 0;
                return (
                  <Link
                    key={exp.id}
                    href={`/expense/${exp.id}`}
                    className={`flex items-center gap-3 p-3 rounded-[16px] hover:bg-[#1f2122] transition-colors ${idx > 0 ? "border-t border-zinc-900 rounded-t-none" : ""}`}
                  >
                    <div className="h-[42px] w-[42px] bg-[#82d0ad]/10 rounded-[14px] flex items-center justify-center shrink-0">
                      <CatIcon className="h-5 w-5 text-[#82d0ad]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-zinc-150 text-sm leading-tight truncate">{exp.description}</h4>
                      <p className="text-[11px] text-zinc-500 mt-0.5 font-medium truncate">
                        Paid by {exp.creator.id === currentUserId ? "You" : exp.creator.name} • {new Date(exp.expenseDate ?? exp.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-extrabold text-white block">
                        {formatCurrency(exp.totalAmount, currency)}
                      </span>
                      {delta !== 0 && (
                        <span className={`text-[10px] font-bold ${delta > 0 ? "text-[#82d0ad]" : "text-[#ef9a86]"}`}>
                          {delta > 0 ? `you lent ${formatCurrency(delta, currency)}` : `you borrowed ${formatCurrency(delta, currency)}`}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}

              {expenses.length === 0 && (
                <p className="text-zinc-550 text-xs text-center py-4">No recent expenses found.</p>
              )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
