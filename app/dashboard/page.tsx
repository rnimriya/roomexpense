import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MonthlySummaryCard } from "@/components/MonthlySummaryCard";
import { NotificationsBell } from "@/components/NotificationsBell";
import { LogoutButton } from "@/components/LogoutButton";
import { Plus, Receipt, TrendingUp, User, Home, Users } from "lucide-react";
import { getUserMembership, ensureApartmentAdmin } from "@/lib/authz";
import { getApartmentBalances } from "@/lib/balances";
import { formatCurrency } from "@/lib/format";
import { lazyTriggerRecurringExpenses, lazyTriggerMonthlySummaryEmail } from "@/app/actions";
import { after } from "next/server";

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

  const [members, expenses, balancesResult] = await Promise.all([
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
    getApartmentBalances(apartment.id),
  ]);

  const users = members.map((m) => m.user);
  const me = users.find((u) => u.id === currentUserId);
  const { netBalances, debts } = balancesResult;
  const netBalance = netBalances.get(currentUserId) ?? 0;
  const currency = apartment.currency;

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
    .filter((r) => Math.abs(r.share) > 0);

  // Display totals for the balance card minis.
  const youAreOwed = roomiesToOwe.filter((r) => r.share > 0).reduce((sum, r) => sum + r.share, 0);
  const youOwe = roomiesToOwe.filter((r) => r.share < 0).reduce((sum, r) => sum - r.share, 0);

  // Real month-over-month group spend change.
  const now = new Date();
  const startCurrent = new Date(now.getFullYear(), now.getMonth(), 1);
  const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const currentMonthSpend = expenses
    .filter((e) => e.createdAt >= startCurrent)
    .reduce((sum, e) => sum + e.totalAmount, 0);
  const prevMonthSpend = expenses
    .filter((e) => e.createdAt >= startPrev && e.createdAt < startCurrent)
    .reduce((sum, e) => sum + e.totalAmount, 0);
  const trendText =
    prevMonthSpend > 0
      ? `${currentMonthSpend >= prevMonthSpend ? "Up" : "Down"} ${Math.abs(Math.round(((currentMonthSpend - prevMonthSpend) / prevMonthSpend) * 100))}% from last month`
      : "This month so far";
  const monthLabel = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const navItems = [
    { href: "/dashboard", label: "Home", icon: Home, active: true },
    { href: "/activity", label: "Activity", icon: Receipt, active: false },
    { href: "/roommates", label: "Roommates", icon: Users, active: false },
    { href: "/profile", label: "Profile", icon: User, active: false },
  ];

  return (
    <div className="flex flex-col md:flex-row h-full bg-[#0c0e0e] text-zinc-50 relative pb-24 md:pb-0">
      {/* Desktop sidebar (Layout 3) */}
      <aside className="hidden md:flex w-[232px] shrink-0 flex-col gap-1.5 bg-[#181a1b] border-r border-zinc-800 px-[18px] py-[26px]">
        <div className="text-[22px] font-extrabold mb-[22px]">
          <span className="text-[#82d0ad]">Rent</span>ify
        </div>
        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-[11px] rounded-[10px] text-sm font-semibold transition-colors ${
                  item.active
                    ? "bg-[#1f2122] text-white border border-zinc-800"
                    : "text-zinc-400 hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4" /> {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex-1" />
        <LogoutButton />
        <div className="flex items-center gap-2.5 border-t border-zinc-800 pt-4">
          <Avatar className="h-9 w-9 border border-[#82d0ad]/25 overflow-hidden relative shrink-0">
            {me?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.image} alt={session.user.name || "User"} width={36} height={36} loading="lazy" className="h-full w-full object-cover rounded-full" />
            )}
            <AvatarFallback className="bg-zinc-800 text-[#82d0ad]">
              <User className="h-4 w-4" />
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">{session.user.name}</div>
            <div className="text-zinc-500 text-xs truncate">{session.user.email}</div>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden pt-8 pb-4 px-6 flex justify-between items-center border-b border-zinc-900 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8 border border-[#82d0ad]/20 overflow-hidden relative">
              {me?.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={me.image} alt={session.user.name || "User"} width={32} height={32} loading="lazy" className="h-full w-full object-cover rounded-full" />
              )}
              <AvatarFallback className="bg-zinc-900 text-[#82d0ad] font-bold text-xs">
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <h1 className="text-base font-black tracking-wide text-white">
              <span className="text-[#82d0ad]">Rent</span>ify
            </h1>
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="px-6 py-6 md:px-8 md:py-7 md:pb-[90px] max-w-[1200px] mx-auto w-full text-left">
            {/* Head */}
            <div className="flex justify-between items-center gap-3 flex-wrap mb-[22px]">
              <div>
                <h1 className="text-[22px] font-extrabold leading-tight">{apartment.name}</h1>
                <p className="text-zinc-500 text-[13px] mt-0.5">
                  {monthLabel} · {users.length} roommate{users.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <NotificationsBell />
                <Link
                  href="/settle"
                  className="px-[18px] py-[11px] rounded-[10px] font-bold text-sm border border-zinc-800 bg-[#181a1b] text-zinc-50 hover:bg-[#1f2122] transition-colors"
                >
                  Settle Up
                </Link>
                <Link
                  href="/expense/new"
                  className="px-[18px] py-[11px] rounded-[10px] font-bold text-sm border border-[#82d0ad] bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] transition-colors"
                >
                  + Add Expense
                </Link>
              </div>
            </div>

            {/* Split columns */}
            <div className="grid gap-4 md:grid-cols-[5fr_7fr] items-start">
              {/* Left stack */}
              <div className="grid gap-4">
                {/* Balance card */}
                <div className="bg-[#181a1b] border border-zinc-800 rounded-2xl p-5">
                  <div className="flex justify-between items-start gap-2">
                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-[0.12em]">
                      Total Balance
                    </p>
                    <div className={`flex items-center gap-1 text-[9px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      netBalance >= 0 ? 'bg-[#82d0ad]/10 text-[#82d0ad]' : 'bg-red-500/10 text-red-400'
                    }`}>
                      <TrendingUp className={`h-3.5 w-3.5 ${netBalance >= 0 ? 'text-[#82d0ad]' : 'text-red-400'}`} /> {trendText}
                    </div>
                  </div>
                  <h2 className="text-[42px] font-extrabold text-[#82d0ad] leading-[1.1] my-2">
                    {netBalance < 0 ? "-" : netBalance > 0 ? "+" : ""}{formatCurrency(netBalance, currency)}
                  </h2>
                  <p className="text-zinc-400 text-[13px]">
                    {netBalance >= 0 ? "You are owed overall" : "You owe overall"}
                  </p>
                  <div className="flex gap-[18px] mt-3.5">
                    <div className="flex-1 bg-[#0c0e0e] border border-zinc-800 rounded-xl p-3">
                      <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-[0.12em]">You are owed</p>
                      <p className="text-lg font-extrabold text-[#82d0ad] mt-1">{formatCurrency(youAreOwed, currency)}</p>
                    </div>
                    <div className="flex-1 bg-[#0c0e0e] border border-zinc-800 rounded-xl p-3">
                      <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-[0.12em]">You owe</p>
                      <p className="text-lg font-extrabold text-zinc-50 mt-1">{formatCurrency(youOwe, currency)}</p>
                    </div>
                  </div>
                </div>

                {/* People card */}
                <div className="bg-[#181a1b] border border-zinc-800 rounded-2xl p-5">
                  <h3 className="text-[15px] font-extrabold mb-3.5">People</h3>
                  <div>
                    {roomiesToOwe.map(({ user: rUser, share }, idx) => (
                      <div
                        key={rUser.id}
                        className={`flex items-center gap-3 py-2.5 ${idx < roomiesToOwe.length - 1 ? "border-b border-zinc-800" : ""}`}
                      >
                        <Avatar className="h-9 w-9 border border-[#82d0ad]/25 overflow-hidden relative shrink-0">
                          {rUser.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={rUser.image} alt={rUser.name || "Roommate"} width={36} height={36} loading="lazy" className="h-full w-full object-cover rounded-full" />
                          )}
                          <AvatarFallback className="bg-zinc-800 text-[#82d0ad]">
                            <User className="h-4 w-4" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm truncate">{rUser.name}</p>
                          <p className="text-zinc-500 text-xs font-medium">
                            {share > 0 ? "owes you" : "you owe them"}
                          </p>
                        </div>
                        <span className={`text-[15px] font-extrabold ${share > 0 ? 'text-[#82d0ad]' : 'text-orange-400'}`}>
                          {formatCurrency(share, currency)}
                        </span>
                      </div>
                    ))}

                    {roomiesToOwe.length === 0 && (
                      <div className="py-6 text-center text-zinc-500 flex flex-col items-center justify-center gap-3">
                        <div className="h-10 w-10 bg-[#82d0ad]/10 rounded-full flex items-center justify-center">
                          <Plus className="h-4 w-4 text-[#82d0ad]" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-zinc-300 text-xs uppercase tracking-wider">No active debts</h4>
                          <p className="text-[9px] text-zinc-500 mt-1">Everyone in the apartment is settled up!</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Monthly summary statistics (real numbers) */}
                <MonthlySummaryCard
                  expenses={expenses.map((e) => ({
                    totalAmount: e.totalAmount,
                    category: e.category,
                    createdAt: e.createdAt.toISOString(),
                    participants: e.participants,
                  }))}
                  currentUserId={currentUserId}
                  currency={currency}
                />
              </div>

              {/* Right: recent expenses */}
              <div className="bg-[#181a1b] border border-zinc-800 rounded-2xl p-5">
                <div className="flex justify-between items-center mb-3.5">
                  <h3 className="text-[15px] font-extrabold">Recent Expenses</h3>
                  <Link
                    href="/activity"
                    className="text-[11px] font-bold text-[#82d0ad] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div>
                  {expenses.slice(0, 5).map((exp, idx) => (
                    <Link
                      key={exp.id}
                      href={`/expense/${exp.id}`}
                      className={`flex items-center gap-3 py-3 ${idx < Math.min(expenses.length, 5) - 1 ? "border-b border-zinc-800" : ""} hover:bg-[#1f2122] -mx-2 px-2 rounded-lg transition-colors`}
                    >
                      <div className="h-10 w-10 bg-[#0c0e0e] border border-zinc-800 rounded-xl flex items-center justify-center shrink-0">
                        <Receipt className="h-4.5 w-4.5 text-[#82d0ad]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{exp.description}</p>
                        <p className="text-zinc-500 text-xs font-medium mt-px">
                          Paid by {exp.creator.name} · {new Date(exp.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      </div>
                      <span className="text-[15px] font-extrabold text-white">
                        {formatCurrency(exp.totalAmount, currency)}
                      </span>
                    </Link>
                  ))}

                  {expenses.length === 0 && (
                    <p className="text-zinc-500 text-xs text-center py-4">No recent expenses found.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Floating Action Button (FAB) — mobile only */}
      <Link
        href="/expense/new"
        className="md:hidden fixed bottom-22 right-5 z-40 bg-[#82d0ad] text-zinc-950 shadow-xl px-4.5 py-2.5 rounded-full flex items-center justify-center gap-1 font-black text-[10px] tracking-wider uppercase active:scale-95 transition-all select-none border border-zinc-900/50 hover:bg-[#71bda0]"
      >
        <Plus className="h-4 w-4 stroke-[3]" /> Add
      </Link>
    </div>
  );
}
