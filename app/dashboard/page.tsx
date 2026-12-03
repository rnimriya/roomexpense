import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { MonthlySummaryCard } from "@/components/MonthlySummaryCard";
import { NotificationsBell } from "@/components/NotificationsBell";
import { LogoutButton } from "@/components/LogoutButton";
import {
  Plus,
  Receipt,
  TrendingUp,
  Home,
  Users,
  User,
  ShoppingCart,
  Zap,
  Wifi,
  Sparkles,
  UtensilsCrossed,
  Car,
  Clapperboard,
  type LucideIcon,
} from "lucide-react";
import { getUserMembership, ensureApartmentAdmin } from "@/lib/authz";
import { getApartmentBalances } from "@/lib/balances";
import { formatCurrency } from "@/lib/format";
import { lazyTriggerRecurringExpenses, lazyTriggerMonthlySummaryEmail } from "@/app/actions";
import { after } from "next/server";

const AV_GRADIENTS = [
  "linear-gradient(135deg,#5eead4,#38bdf8)",
  "linear-gradient(135deg,#fbbf24,#fb7185)",
  "linear-gradient(135deg,#a78bfa,#f472b6)",
  "linear-gradient(135deg,#38bdf8,#a78bfa)",
  "linear-gradient(135deg,#fb7185,#fbbf24)",
  "linear-gradient(135deg,#5eead4,#a78bfa)",
];

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Rent: Home,
  Groceries: ShoppingCart,
  Utilities: Zap,
  Internet: Wifi,
  Cleaning: Sparkles,
  Food: UtensilsCrossed,
  Transport: Car,
  Entertainment: Clapperboard,
};

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/activity", label: "Activity", icon: Receipt },
  { href: "/roommates", label: "Roommates", icon: Users },
  { href: "/profile", label: "Profile", icon: User },
];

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

  // Owed / owe totals from the same simplified debts.
  const owedToMe = debts
    .filter((d) => d.creditor === currentUserId)
    .reduce((sum, d) => sum + d.amount, 0);
  const iOwe = debts
    .filter((d) => d.debtor === currentUserId)
    .reduce((sum, d) => sum + d.amount, 0);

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

  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const myName = me?.name || session.user.name || "there";
  const firstName = myName.split(" ")[0];
  const myEmail = me?.email || session.user.email || "";

  const gradientFor = (userId: string) => {
    const idx = users.findIndex((u) => u.id === userId);
    return AV_GRADIENTS[(idx < 0 ? 0 : idx) % AV_GRADIENTS.length];
  };

  const renderAvatar = (
    user: { id: string; name: string | null; image: string | null },
    sizeClass: string,
    textClass: string
  ) =>
    user.image ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt={user.name || "User"}
        width={44}
        height={44}
        loading="lazy"
        className={`${sizeClass} shrink-0 rounded-full object-cover`}
      />
    ) : (
      <div
        className={`${sizeClass} ${textClass} flex shrink-0 items-center justify-center rounded-full font-extrabold text-[#0a0f14]`}
        style={{ background: gradientFor(user.id) }}
      >
        {user.name?.charAt(0) || "U"}
      </div>
    );

  return (
    <div className="db-root flex min-h-screen text-[#f2f5f7]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 z-10 hidden h-screen w-[252px] shrink-0 flex-col gap-1.5 border-r border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.015)] px-5 py-[30px] backdrop-blur-[8px] min-[861px]:flex">
        <div className="mb-1 text-[23px] font-extrabold tracking-[-0.02em]">
          Rent<span className="db-grad-text">ify</span>
        </div>
        <div className="mb-7 text-xs font-semibold text-[#8b96a3]">
          {apartment.name} · {members.length} roommates
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/dashboard";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-[13px] px-3.5 py-[11px] text-sm font-semibold ${
                isActive
                  ? "border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] text-white"
                  : "text-[#aeb9c4] hover:bg-[rgba(255,255,255,0.03)]"
              }`}
            >
              <Icon className="h-[19px] w-[19px] shrink-0" />
              {item.label}
            </Link>
          );
        })}
        <div className="flex-1" />
        <div className="flex items-center gap-2.5 rounded-[15px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] p-3">
          {renderAvatar(
            { id: currentUserId, name: myName, image: me?.image ?? null },
            "h-9 w-9",
            "text-[13px]"
          )}
          <div className="min-w-0">
            <b className="block truncate text-[13px]">{myName}</b>
            <small className="block truncate text-[11px] text-[#8b96a3]">{myEmail}</small>
          </div>
          <LogoutButton variant="icon" />
        </div>
      </aside>

      {/* Main */}
      <main className="relative z-10 mx-auto w-full max-w-[1060px] flex-1 px-[18px] pt-[22px] pb-[110px] min-[861px]:px-9 min-[861px]:pt-8 min-[861px]:pb-[90px]">
        {/* Topbar */}
        <div className="mb-[26px] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-[21px] font-extrabold tracking-[-0.02em] min-[861px]:text-[25px]">
              {apartment.name}
            </h1>
            <p className="mt-[3px] text-[13px] font-medium text-[#8b96a3]">
              {greeting}, {firstName} — here&apos;s where things stand.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <NotificationsBell />
            <Link
              href="/expense/new"
              className="db-grad-bg hidden items-center gap-2 rounded-[13px] px-5 py-3 text-sm font-bold text-[#08131a] min-[861px]:inline-flex"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} /> Add Expense
            </Link>
          </div>
        </div>

        <div className="grid gap-[18px] min-[861px]:grid-cols-[1.5fr_1fr]">
          {/* Balance card */}
          <section className="rounded-[22px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] p-[26px] backdrop-blur-[10px]">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8b96a3]">
              Total Balance
            </div>
            <div className="db-grad-text mt-3 mb-1 text-[38px] font-extrabold tracking-[-0.03em] min-[861px]:text-[47px]">
              {netBalance < 0 ? "−" : "+"}
              {formatCurrency(netBalance, currency)}
            </div>
            <span className="mt-2.5 inline-flex items-center gap-[5px] rounded-full border border-[rgba(94,234,212,0.25)] bg-[rgba(94,234,212,0.1)] px-[11px] py-1 text-[11px] font-extrabold text-[#5eead4]">
              <TrendingUp className="h-[13px] w-[13px]" strokeWidth={2.5} /> {trendText}
            </span>
            <div className="mt-[22px] grid grid-cols-2 gap-3">
              <div className="rounded-[15px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.02)] px-4 py-3.5">
                <small className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8b96a3]">
                  You are owed
                </small>
                <b className="mt-[5px] block text-[21px] tracking-[-0.02em] text-[#5eead4]">
                  {formatCurrency(owedToMe, currency)}
                </b>
              </div>
              <div className="rounded-[15px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.02)] px-4 py-3.5">
                <small className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8b96a3]">
                  You owe
                </small>
                <b className="mt-[5px] block text-[21px] tracking-[-0.02em] text-[#fb7185]">
                  {formatCurrency(iOwe, currency)}
                </b>
              </div>
            </div>
            <div className="mt-[18px] flex gap-2.5">
              <Link
                href="/settle"
                className="db-grad-bg flex flex-1 items-center justify-center rounded-[13px] px-5 py-3 text-sm font-bold text-[#08131a]"
              >
                Settle Up
              </Link>
              <Link
                href="/expense/new"
                className="flex flex-1 items-center justify-center rounded-[13px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] px-5 py-3 text-sm font-bold text-[#f2f5f7]"
              >
                Add Expense
              </Link>
            </div>
          </section>

          {/* Monthly summary (real numbers) */}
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

        {/* People balances */}
        <div className="mt-7 mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold">People balances</h2>
          <Link href="/roommates" className="text-xs font-bold text-[#5eead4]">
            View all
          </Link>
        </div>
        <div>
          {roomiesToOwe.map(({ user: rUser, share }) => (
            <div
              key={rUser.id}
              className="mb-2.5 flex items-center gap-3.5 rounded-[17px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] px-[18px] py-[15px] backdrop-blur-[8px]"
            >
              {renderAvatar(rUser, "h-[43px] w-[43px]", "text-sm")}
              <div className="min-w-0 flex-1">
                <b className="block truncate text-sm">{rUser.name}</b>
                <small className="block truncate text-xs font-medium text-[#8b96a3]">{rUser.email}</small>
              </div>
              <div className="text-right">
                <b className={`text-[15px] tracking-[-0.01em] ${share > 0 ? "text-[#5eead4]" : "text-[#fb7185]"}`}>
                  {share > 0 ? "+" : "−"}
                  {formatCurrency(share, currency)}
                </b>
                <small className={`mt-0.5 block text-[11px] font-bold ${share > 0 ? "text-[#5eead4]" : "text-[#fb7185]"}`}>
                  {share > 0 ? "owes you" : "you owe"}
                </small>
              </div>
            </div>
          ))}

          {roomiesToOwe.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[17px] border border-dashed border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] p-8 text-center backdrop-blur-[8px]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[rgba(94,234,212,0.1)]">
                <Plus className="h-4 w-4 text-[#5eead4]" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#f2f5f7]">No active debts</h4>
                <p className="mt-1 text-[11px] text-[#8b96a3]">Everyone in the apartment is settled up!</p>
              </div>
            </div>
          )}
        </div>

        {/* Recent expenses */}
        <div className="mt-7 mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-extrabold">Recent expenses</h2>
          <Link href="/activity" className="text-xs font-bold text-[#5eead4]">
            View all
          </Link>
        </div>
        <div>
          {expenses.slice(0, 5).map((exp) => {
            const CategoryIcon = CATEGORY_ICONS[exp.category] ?? Receipt;
            return (
              <Link
                key={exp.id}
                href={`/expense/${exp.id}`}
                className="mb-2.5 flex items-center gap-3.5 rounded-[17px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)] px-[18px] py-[15px] backdrop-blur-[8px] transition-colors hover:bg-[rgba(255,255,255,0.07)]"
              >
                <div className="flex h-[43px] w-[43px] shrink-0 items-center justify-center rounded-[13px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.05)]">
                  <CategoryIcon className="h-[19px] w-[19px] text-[#c9d4de]" />
                </div>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{exp.description}</b>
                  <small className="block truncate text-xs font-medium text-[#8b96a3]">
                    {exp.creator.name ?? "Someone"} paid ·{" "}
                    {new Date(exp.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </small>
                </div>
                <span className="hidden shrink-0 rounded-full border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.06)] px-[9px] py-[3px] text-[10px] font-extrabold uppercase tracking-[0.06em] text-[#8b96a3] min-[480px]:inline-block">
                  {exp.category}
                </span>
                <div className="shrink-0 text-right">
                  <b className="text-[15px] tracking-[-0.01em]">{formatCurrency(exp.totalAmount, currency)}</b>
                </div>
              </Link>
            );
          })}

          {expenses.length === 0 && (
            <p className="py-4 text-center text-xs text-[#8b96a3]">No recent expenses found.</p>
          )}
        </div>
      </main>

      {/* Floating Action Button (mobile) */}
      <Link
        href="/expense/new"
        className="db-grad-bg fixed right-[18px] bottom-24 z-[51] flex items-center gap-1.5 rounded-full px-5 py-[13px] text-[13px] font-extrabold text-[#08131a] shadow-[0_12px_28px_rgba(56,189,248,0.35)] min-[861px]:hidden"
      >
        <Plus className="h-4 w-4" strokeWidth={3} /> Add
      </Link>

      {/* Bottom nav (mobile) */}
      <nav className="fixed right-3 bottom-3 left-3 z-50 flex justify-around rounded-[20px] border border-[rgba(255,255,255,0.09)] bg-[rgba(13,17,23,0.88)] px-1.5 py-2 backdrop-blur-[14px] min-[861px]:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/dashboard";
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-[3px] rounded-[12px] px-[10px] py-[6px] text-[10px] font-semibold ${
                isActive ? "bg-[rgba(94,234,212,0.1)] text-[#5eead4]" : "text-[#aeb9c4]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
        <LogoutButton variant="nav" />
      </nav>
    </div>
  );
}
