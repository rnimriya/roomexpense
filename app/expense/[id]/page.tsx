import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import ExpenseDetailClient from "./ExpenseDetailClient";

export default async function ExpenseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const { id } = await params;
  
  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const expense = await prisma.expense.findUnique({
    where: { 
      id,
      isDeleted: false, // Ensure we don't load deleted ones
    },
    include: {
      creator: { select: { id: true, name: true, email: true, image: true } },
      participants: {
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
      },
      comments: {
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      editHistories: {
        include: {
          editor: { select: { id: true, name: true, email: true, image: true } },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!expense) {
    // Real 404 (audit fix: was a soft-404/redirect for deleted or
    // nonexistent expenses).
    notFound();
  }

  const [membership, users, settlementCount] = await Promise.all([
    prisma.apartmentMember.findUnique({
      where: { apartmentId_userId: { apartmentId: expense.apartmentId, userId: currentUserId } },
    }),
    prisma.user.findMany({
      where: { apartmentMembers: { some: { apartmentId: expense.apartmentId } } },
      select: { id: true, name: true, email: true, image: true },
    }),
    // Audit F-2: warn before editing/deleting when settlements exist —
    // balances are derived, so changing an expense after settlement
    // silently flips who owes whom.
    prisma.settlement.count({ where: { apartmentId: expense.apartmentId } }),
  ]);
  // Non-members get the same 404 as a nonexistent expense (no existence leak).
  if (!membership) notFound();

  return (
    <ExpenseDetailClient
      expense={expense}
      currentUserId={currentUserId}
      users={users}
      hasSettlements={settlementCount > 0}
    />
  );
}
