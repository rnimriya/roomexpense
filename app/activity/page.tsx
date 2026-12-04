import { prisma } from "@/lib/prisma";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ExportCSVButton } from "@/components/ExportCSVButton";
import { NotificationsBell } from "@/components/NotificationsBell";
import { getUserMembership } from "@/lib/authz";
import { ActivityClient, type ActivityItem } from "./ActivityClient";

export default async function ActivityPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const membership = await getUserMembership(currentUserId);
  if (!membership) redirect("/apartment/new");
  const apartmentId = membership.apartmentId;
  const currency = membership.apartment.currency;

  const [users, expenses, settlements, comments] = await Promise.all([
    prisma.user.findMany({
      where: { apartmentMembers: { some: { apartmentId } } },
      select: { id: true, name: true, email: true, image: true },
    }),
    // Exclude soft deleted expenses and templates from activity list
    prisma.expense.findMany({
      where: {
        apartmentId,
        isDeleted: false,
        isRecurring: false,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.settlement.findMany({
      where: { apartmentId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.comment.findMany({
      where: { expense: { apartmentId, isDeleted: false } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { expense: { select: { id: true, description: true } } },
    }),
  ]);

  // CSV export keeps its original shape (expenses + settlements only)
  const csvActivity = [
    ...expenses.map(e => ({ type: 'expense' as const, date: e.expenseDate ?? e.createdAt, data: e })),
    ...settlements.map(s => ({ type: 'settlement' as const, date: s.createdAt, data: s }))
  ].sort((a, b) => b.date.getTime() - a.date.getTime());
  const serializedActivity = csvActivity.map(act => ({
    ...act,
    date: act.date.toISOString(),
    data: {
      ...act.data,
      createdAt: act.data.createdAt.toISOString(),
      updatedAt: act.data.updatedAt.toISOString(),
      nextRecurringDate: (act.data as any).nextRecurringDate ? ((act.data as any).nextRecurringDate as Date).toISOString() : null,
    }
  }));
  const serializedUsers = users.map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
  }));

  // Unified feed for the client (expenses + settlements + comments)
  const items: ActivityItem[] = [
    ...expenses.map((e): ActivityItem => ({
      type: "expense",
      id: e.id,
      date: (e.expenseDate ?? e.createdAt).toISOString(),
      description: e.description,
      totalAmount: e.totalAmount,
      creatorId: e.creatorId,
    })),
    ...settlements.map((s): ActivityItem => ({
      type: "settlement",
      id: s.id,
      date: s.createdAt.toISOString(),
      amount: s.amount,
      payerId: s.payerId,
      payeeId: s.payeeId,
      note: s.note,
    })),
    ...comments.map((c): ActivityItem => ({
      type: "comment",
      id: c.id,
      date: c.createdAt.toISOString(),
      content: c.content,
      userId: c.userId,
      expenseId: c.expenseId,
      expenseDescription: c.expense.description,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      {/* Header — logo only */}
      <div className="pt-8 pb-4 px-3 sm:px-6 flex justify-between items-center bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-black tracking-wide text-white">
            <img src="/logo.webp" alt="Rentify" className="h-7 w-auto" />
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <ExportCSVButton activities={serializedActivity} users={serializedUsers} />
          <NotificationsBell />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 py-6 sm:px-6">
          <ActivityClient
            items={items}
            users={users}
            currentUserId={currentUserId}
            currency={currency}
          />
        </div>
      </ScrollArea>
    </div>
  );
}
