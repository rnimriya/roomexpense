import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Download your own data. ?format=json (default) returns profile +
 * memberships + expenses you took part in + settlements + notifications.
 * ?format=csv returns your expenses as CSV. Password hashes are never included.
 */
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const format = new URL(req.url).searchParams.get("format") || "json";

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
      venmoHandle: true,
      cashAppHandle: true,
      zelleHandle: true,
      upiId: true,
      createdAt: true,
    },
  });
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const memberships = await prisma.apartmentMember.findMany({
    where: { userId },
    include: { apartment: { select: { id: true, name: true, plan: true, currency: true } } },
  });
  const participations = await prisma.expenseParticipant.findMany({
    // Deleted expenses stay deleted in exports too (audit fix).
    where: { userId, expense: { isDeleted: false } },
    include: {
      expense: {
        select: {
          id: true,
          description: true,
          category: true,
          totalAmount: true,
          splitType: true,
          expenseDate: true,
          createdAt: true,
          apartmentId: true,
          creatorId: true,
        },
      },
    },
    orderBy: { expense: { createdAt: "desc" } },
  });
  const settlements = await prisma.settlement.findMany({
    where: { OR: [{ payerId: userId }, { payeeId: userId }] },
    orderBy: { createdAt: "desc" },
  });

  if (format === "csv") {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      ["Date", "Description", "Category", "Total", "You paid", "You owed", "Split type"].join(","),
      ...participations.map((p) =>
        [
          (p.expense.expenseDate ?? p.expense.createdAt).toISOString().slice(0, 10),
          esc(p.expense.description),
          esc(p.expense.category),
          (p.expense.totalAmount / 100).toFixed(2),
          (p.amountPaid / 100).toFixed(2),
          (p.amountOwed / 100).toFixed(2),
          p.expense.splitType,
        ].join(",")
      ),
    ];
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="rentify-my-expenses.csv"',
      },
    });
  }

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { type: true, title: true, body: true, createdAt: true },
  });

  return NextResponse.json(
    {
      exportedAt: new Date().toISOString(),
      user,
      apartments: memberships.map((m) => ({
        apartmentId: m.apartment.id,
        name: m.apartment.name,
        plan: m.apartment.plan,
        currency: m.apartment.currency,
        isAdmin: m.isAdmin,
        joinedAt: m.joinedAt,
      })),
      expenses: participations.map((p) => ({
        ...p.expense,
        youPaidCents: p.amountPaid,
        youOwedCents: p.amountOwed,
      })),
      settlements,
      notifications,
    },
    {
      headers: {
        "Content-Disposition": 'attachment; filename="rentify-my-data.json"',
      },
    }
  );
}
