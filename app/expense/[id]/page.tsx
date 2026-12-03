import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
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
    redirect("/dashboard");
  }

  const [membership, users] = await Promise.all([
    prisma.apartmentMember.findUnique({
      where: { apartmentId_userId: { apartmentId: expense.apartmentId, userId: currentUserId } },
    }),
    prisma.user.findMany({
      where: { apartmentMembers: { some: { apartmentId: expense.apartmentId } } },
      select: { id: true, name: true, email: true, image: true },
    }),
  ]);
  if (!membership) redirect("/dashboard");

  return (
    <ExpenseDetailClient 
      expense={expense} 
      currentUserId={currentUserId} 
      users={users} 
    />
  );
}
