import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { effectivePlan, isOnTrial, trialDaysLeft } from "@/lib/plans";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Shield, Bell, HelpCircle, ChevronRight, User, Home, ShoppingCart, BarChart3, Upload, Palette } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import Link from "next/link";
import { ProfileDataActions } from "@/components/ProfileDataActions";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { formatCurrency } from "@/lib/format";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  // Load user details and apartment
  const user = await prisma.user.findUnique({
    where: { id: currentUserId },
    include: {
      apartmentMembers: {
        include: {
          apartment: true,
        },
      },
    },
  });

  const apartmentName = user?.apartmentMembers?.[0]?.apartment?.name || "Downtown Loft";
  const apartmentPlan = user?.apartmentMembers?.[0]?.apartment ? effectivePlan(user.apartmentMembers[0].apartment) : "FREE";
  const apartmentOnTrial = user?.apartmentMembers?.[0]?.apartment ? isOnTrial(user.apartmentMembers[0].apartment) : false;
  const apartmentTrialDaysLeft = user?.apartmentMembers?.[0]?.apartment ? trialDaysLeft(user.apartmentMembers[0].apartment) : 0;
  const apartmentCurrency = user?.apartmentMembers?.[0]?.apartment?.currency || "USD";

  // Profile stats (v0 pattern): tracked total, expenses count, member duration
  const [trackedAgg, expensesCount] = await Promise.all([
    prisma.expenseParticipant.aggregate({
      where: { userId: currentUserId, expense: { isDeleted: false, isRecurring: false } },
      _sum: { amountOwed: true },
    }),
    prisma.expenseParticipant.count({
      where: { userId: currentUserId, expense: { isDeleted: false, isRecurring: false } },
    }),
  ]);
  const trackedTotal = trackedAgg._sum.amountOwed ?? 0;
  const memberMonths = user?.createdAt
    ? Math.max(1, Math.round((Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : 1;
  const trackedLabel = trackedTotal >= 100000
    ? `$${(trackedTotal / 100000).toFixed(1)}k`
    : formatCurrency(trackedTotal, apartmentCurrency);

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24 select-none">
      {/* Header - Mock 3 style */}
      <div className="pt-8 pb-4 px-3 sm:px-6 flex justify-between items-center bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-black tracking-wide text-white">
            <img src="/logo.webp" alt="Rentify" className="h-7 w-auto" />
          </h1>
        </div>
        <button className="text-[10px] font-bold text-zinc-400 hover:text-zinc-200 tracking-wider flex items-center gap-1">
          <Bell className="h-4 w-4" />
        </button>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 py-6 sm:px-6 space-y-6 text-left">
          
          {/* Centered profile header (v0 pattern) */}
          <div className="flex flex-col items-center text-center pt-2">
            <Avatar className="h-[84px] w-[84px] border-2 border-[#82d0ad]/30 overflow-hidden relative shrink-0">
              <SafeAvatarImage src={user?.image} alt={session.user.name || "User"} iconClassName="h-9 w-9 text-[#82d0ad]" />
            </Avatar>
            <h2 className="text-[19px] font-extrabold text-white leading-tight mt-3 tracking-tight">
              {session.user.name || "Roommate User"}
            </h2>
            <p className="text-xs text-zinc-500 mt-1 font-semibold">
              {session.user.email}
            </p>
            <div className="flex items-center gap-2 mt-2.5">
              <span className="text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider text-[#82d0ad] bg-[#82d0ad]/10 border border-[#82d0ad]/20">
                {apartmentPlan}
              </span>
              <span className="text-[10px] text-zinc-455 font-medium">
                {apartmentName}
              </span>
              {apartmentOnTrial && (
                <span className="text-[10px] text-zinc-455 font-medium">
                  Trial — {apartmentTrialDaysLeft}d left
                </span>
              )}
            </div>
          </div>

          {/* Stats row (v0 pattern) */}
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[22px] grid grid-cols-3 py-3">
            <div className="text-center px-2">
              <b className="text-base font-extrabold text-white block">{trackedLabel}</b>
              <small className="text-[10px] text-zinc-500 font-bold">Tracked</small>
            </div>
            <div className="text-center px-2 border-l border-zinc-900">
              <b className="text-base font-extrabold text-white block">{expensesCount}</b>
              <small className="text-[10px] text-zinc-500 font-bold">Expenses</small>
            </div>
            <div className="text-center px-2 border-l border-zinc-900">
              <b className="text-base font-extrabold text-white block">{memberMonths} mo</b>
              <small className="text-[10px] text-zinc-500 font-bold">Member</small>
            </div>
          </div>

          {/* Settings Section Categories */}
          <div className="space-y-4">
            <h3 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">
              settings preferences
            </h3>

            <div className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-1.5 divide-y divide-zinc-900">
              {/* Theme */}
              <div className="flex items-center justify-between gap-3 px-3 py-3">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <Palette className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Theme</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Dark, Light or Basic</p>
                  </div>
                </div>
                <ThemeToggle />
              </div>

              {/* Profile details */}
              <Link href="/profile/account" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <User className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Account Information</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Manage your personal email and name</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Security */}
              <Link href="/profile/security" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <Shield className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Privacy & Security</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Password updates and session logs</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Notifications */}
              <Link href="/profile/notifications" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <Bell className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Push Notifications</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Receive nudge and activity alerts</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Rent Split */}
              <Link href="/rent" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <Home className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Rent Split Calculator</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">By room size, income, or move-in date</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Grocery */}
              <Link href="/grocery" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <ShoppingCart className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Shared Grocery List</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">One list for the whole apartment</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Reports */}
              <Link href="/reports" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <BarChart3 className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Monthly Report</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Category totals, CSV and print</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Import */}
              <Link href="/import" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <Upload className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Import Expenses (CSV)</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Bring history from Splitwise or a spreadsheet</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>

              {/* Help & Support */}
              <Link href="/profile/help" className="flex items-center justify-between gap-3 px-3 py-3 hover:bg-[#1f2122] rounded-[16px] transition-colors cursor-pointer">
                <div className="flex items-center gap-3.5">
                  <div className="h-9 w-9 bg-[#1e2021] rounded-[12px] flex items-center justify-center shrink-0">
                    <HelpCircle className="h-4.5 w-4.5 text-zinc-400" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Help & Support</h4>
                    <p className="text-[9px] text-zinc-500 font-medium mt-0.5">Frequently asked questions and guides</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-500" />
              </Link>
            </div>
          </div>

          {/* Your data */}
          <div className="space-y-3">
            <h3 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">
              your data
            </h3>
            <ProfileDataActions />
            <p className="text-[9px] text-zinc-600 leading-relaxed">
              Read our <Link href="/privacy" className="text-[#82d0ad] hover:underline">Privacy Policy</Link> and{" "}
              <Link href="/terms" className="text-[#82d0ad] hover:underline">Terms</Link>.
            </p>
          </div>

          {/* Secure Trust Badge */}
          <div className="border border-dashed border-zinc-850 rounded-[24px] p-8 text-center bg-[#0c0e0e] my-4 select-none">
            <h4 className="text-zinc-700 font-extrabold text-lg tracking-[0.15em] uppercase">Security</h4>
            <p className="text-[9px] text-zinc-500 mt-1 leading-relaxed">End-to-end encrypted room splits</p>
          </div>

        </div>
      </ScrollArea>
    </div>
  );
}
