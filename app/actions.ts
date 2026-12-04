"use server";

import { prisma } from "@/lib/prisma";
import { effectivePlan, maxMembers, MEMBER_LIMIT_ERROR, TRIAL_DAYS } from "@/lib/plans";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACTIVE_APARTMENT_COOKIE } from "@/lib/authz";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { enforceRateLimit, checkRateLimit } from "@/lib/rateLimit";
import {
  requireUserId,
  requireMembership,
  requireUserApartment,
  ensureApartmentAdmin,
} from "@/lib/authz";
import { getApartmentBalances, splitEqual, splitByPercent } from "@/lib/balances";
import { notifyApartmentMembers, notifyUser } from "@/lib/notify";
import { sendMail, isMailConfigured } from "@/lib/mail";
import { formatCurrency } from "@/lib/format";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth";
import { parseDateToISO } from "@/lib/receipt-ocr";
import { MAX_AMOUNT_CENTS } from "@/lib/action-error";

// FREE plan = up to 3 members + unlimited expenses (owner order 2026-12-04).
// Premium gates extras only (CSV import, deposit tracking, unlimited members)
// — never core splitting.
function assertPremium(apartment: { plan: string; planExpiresAt?: Date | null }, feature: string) {
  if (effectivePlan(apartment) !== "PREMIUM") {
    throw new Error(`PREMIUM_REQUIRED: ${feature} is a Premium feature. Upgrade your household to unlock it.`);
  }
}

function assertValidAmount(amount: number) {
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    throw new Error("Amount must be a positive amount.");
  }
  if (amount > MAX_AMOUNT_CENTS) {
    throw new Error("Amount is too large. Please check the amount and try again.");
  }
}

/**
 * Convert a thrown error into a message safe to show the user. Our own
 * validation messages are plain English and pass through; Prisma/infra
 * errors are replaced with a friendly fallback (real error is logged).
 * Server actions RETURN these instead of throwing, because Next.js redacts
 * thrown action errors in production builds.
 */
function toUserError(e: unknown, fallback: string): string {
  console.error(e);
  if (e instanceof Error) {
    const m = e.message;
    if (m && !/prisma|P20\d\d|Invalid `|invocation|ECONN|ETIMEDOUT|fetch failed|digest/i.test(m)) {
      return m;
    }
  }
  return fallback;
}

/** Normalize a user-pasted receipt link: add https:// when the protocol is missing. Returns null when empty/invalid. */
function normalizeReceiptUrl(raw?: string): string | null {
  if (!raw) return null;
  let u = raw.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const url = new URL(u);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function assertValidDescription(description: string) {
  const d = (description || "").trim();
  if (!d) throw new Error("Description is required.");
  if (d.length > 200) throw new Error("Description is too long (max 200 characters).");
  return d;
}

async function createExpenseInternal(data: {
  creatorId?: string;
  description: string;
  totalAmount: number;
  splitType: "EQUAL" | "EXACT" | "PERCENTAGE";
  category?: string;
  receiptUrl?: string;
  expenseDate?: string; // yyyy-mm-dd (receipt scan / manual)
  isRecurring?: boolean;
  recurringInterval?: string;
  customSplits?: { userId: string; percent?: number; amount?: number }[];
}) {
  await enforceRateLimit(15, 60000);
  const creatorId = await requireUserId();
  const membership = await requireUserApartment(creatorId);
  const apartmentId = membership.apartmentId;

  assertValidAmount(data.totalAmount);
  const description = assertValidDescription(data.description);
  const receiptUrl = normalizeReceiptUrl(data.receiptUrl);
  if (data.receiptUrl?.trim() && !receiptUrl) {
    throw new Error("That receipt link doesn't look valid. Paste a full web link or leave it empty.");
  }
  let expenseDate: Date | null = null;
  if (data.expenseDate) {
    const iso = parseDateToISO(data.expenseDate);
    if (!iso) throw new Error("Expense date is not a valid date.");
    expenseDate = new Date(`${iso}T12:00:00.000Z`);
  }

  const members = await prisma.apartmentMember.findMany({
    where: { apartmentId },
    select: { userId: true },
    orderBy: { joinedAt: "asc" },
  });
  const memberIds = members.map((m) => m.userId);
  if (memberIds.length === 0) throw new Error("No roommates in this apartment to split with.");

  let participantsData: { userId: string; amountPaid: number; amountOwed: number }[] = [];

  if (data.splitType === "EXACT") {
    if (!data.customSplits || data.customSplits.length === 0) {
      throw new Error("Exact split requires an amount for each roommate.");
    }
    const byUser = new Map(data.customSplits.map((cs) => [cs.userId, cs.amount ?? 0]));
    for (const uid of byUser.keys()) {
      if (!memberIds.includes(uid)) throw new Error("Split includes someone who is not in this apartment.");
    }
    const owed = memberIds.map((uid) => byUser.get(uid) ?? 0);
    if (owed.some((v) => !Number.isInteger(v) || v < 0)) throw new Error("Split amounts must be zero or positive.");
    const sum = owed.reduce((a, b) => a + b, 0);
    if (sum !== data.totalAmount) throw new Error("Exact split amounts must add up to the total amount.");
    participantsData = memberIds.map((uid, i) => ({
      userId: uid,
      amountPaid: uid === creatorId ? data.totalAmount : 0,
      amountOwed: owed[i],
    }));
  } else if (data.splitType === "PERCENTAGE") {
    if (!data.customSplits || data.customSplits.length === 0) {
      throw new Error("Percentage split requires a percentage for each roommate.");
    }
    const byUser = new Map(data.customSplits.map((cs) => [cs.userId, cs.percent ?? 0]));
    for (const uid of byUser.keys()) {
      if (!memberIds.includes(uid)) throw new Error("Split includes someone who is not in this apartment.");
    }
    const percents = memberIds.map((uid) => byUser.get(uid) ?? 0);
    if (percents.some((v) => v < 0 || v > 100)) throw new Error("Percentages must be between 0 and 100.");
    const sum = percents.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 100) > 0.01) throw new Error("Percentages must add up to 100%.");
    const owed = splitByPercent(data.totalAmount, percents);
    participantsData = memberIds.map((uid, i) => ({
      userId: uid,
      amountPaid: uid === creatorId ? data.totalAmount : 0,
      amountOwed: owed[i],
    }));
  } else {
    const owed = splitEqual(data.totalAmount, memberIds.length);
    participantsData = memberIds.map((uid, i) => ({
      userId: uid,
      amountPaid: uid === creatorId ? data.totalAmount : 0,
      amountOwed: owed[i],
    }));
  }

  let nextRecurringDate: Date | null = null;
  if (data.isRecurring && data.recurringInterval === "MONTHLY") {
    const now = new Date();
    nextRecurringDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }

  const expense = await prisma.$transaction(async (tx) => {
    const created = await tx.expense.create({
      data: {
        apartmentId,
        creatorId,
        description,
        category: (data.category || "General").slice(0, 50),
        totalAmount: data.totalAmount,
        splitType: data.splitType,
        receiptUrl,
        expenseDate,
        isRecurring: data.isRecurring || false,
        recurringInterval: data.recurringInterval || null,
        nextRecurringDate,
      },
    });
    await tx.expenseParticipant.createMany({
      data: participantsData.map((p) => ({ expenseId: created.id, ...p })),
    });
    return created;
  });

  const creator = await prisma.user.findUnique({ where: { id: creatorId }, select: { name: true } });
  await notifyApartmentMembers({
    apartmentId,
    actorId: creatorId,
    type: "expense",
    title: "New expense added",
    body: `${creator?.name || "A roommate"} added "${description}" (${formatCurrency(data.totalAmount, membership.apartment.currency)}).`,
    link: `/expense/${expense.id}`,
  });

  revalidatePath("/dashboard");
  revalidatePath("/activity");
  return { id: expense.id };
}

/**
 * Public action: returns { id } on success or { error } with a user-readable
 * message on failure. Never throws — Next.js redacts thrown action errors
 * in production, which used to surface as a cryptic "Server Components
 * render" toast.
 */
export async function createExpenseAction(data: {
  creatorId?: string;
  description: string;
  totalAmount: number;
  splitType: "EQUAL" | "EXACT" | "PERCENTAGE";
  category?: string;
  receiptUrl?: string;
  expenseDate?: string;
  isRecurring?: boolean;
  recurringInterval?: string;
  customSplits?: { userId: string; percent?: number; amount?: number }[];
}): Promise<{ id: string } | { error: string }> {
  try {
    return await createExpenseInternal(data);
  } catch (e) {
    return { error: toUserError(e, "Could not add the expense. Please check the details and try again.") };
  }
}

async function createSettlementInternal(data: {
  payerId?: string;
  payeeId: string;
  amount: number;
  note?: string;
}) {
  await enforceRateLimit(15, 60000);
  const payerId = await requireUserId();
  const membership = await requireUserApartment(payerId);
  const apartmentId = membership.apartmentId;

  assertValidAmount(data.amount);
  if (!data.payeeId || data.payeeId === payerId) {
    throw new Error("Choose a roommate to settle with.");
  }
  await requireMembership(data.payeeId, apartmentId);

  // Overpayment guard: you cannot settle more than the simplified debt says you owe.
  const { debts } = await getApartmentBalances(apartmentId);
  const owed = debts
    .filter((d) => d.debtor === payerId && d.creditor === data.payeeId)
    .reduce((sum, d) => sum + d.amount, 0);
  if (owed <= 0) throw new Error("You do not owe this roommate anything right now.");
  if (data.amount > owed) {
    throw new Error(`Amount exceeds what you owe (${formatCurrency(owed, membership.apartment.currency)}).`);
  }

  await prisma.settlement.create({
    data: { apartmentId, payerId, payeeId: data.payeeId, amount: data.amount, note: data.note?.trim().slice(0, 200) || null },
  });

  const payer = await prisma.user.findUnique({ where: { id: payerId }, select: { name: true } });
  await notifyUser({
    userId: data.payeeId,
    apartmentId,
    type: "settlement",
    title: "Settlement received",
    body: `${payer?.name || "A roommate"} settled ${formatCurrency(data.amount, membership.apartment.currency)} with you.`,
    link: "/activity",
  });

  revalidatePath("/dashboard");
  revalidatePath("/activity");
  revalidatePath("/settle");
  return { ok: true as const };
}

/** Public action: returns { ok } or { error } with a user-readable message. Never throws (see createExpenseAction). */
export async function createSettlementAction(data: {
  payerId?: string;
  payeeId: string;
  amount: number;
  note?: string;
}): Promise<{ ok: true } | { error: string }> {
  try {
    return await createSettlementInternal(data);
  } catch (e) {
    return { error: toUserError(e, "Could not record the payment. Please try again.") };
  }
}

// Lazy Cron Recurring Auto-Posting Check (scoped to the caller's apartment, catch-up loop)
export async function lazyTriggerRecurringExpenses() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const now = new Date();

  const recurringTemplates = await prisma.expense.findMany({
    where: {
      apartmentId: membership.apartmentId,
      isRecurring: true,
      nextRecurringDate: { lte: now },
      isDeleted: false,
    },
    include: { participants: true },
  });

  if (recurringTemplates.length === 0) return;

  await prisma.$transaction(async (tx) => {
    for (const template of recurringTemplates) {
      let nextDate = template.nextRecurringDate || now;
      let guard = 0;
      while (nextDate <= now && guard < 24) {
        const formattedMonth = nextDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
        const newExpense = await tx.expense.create({
          data: {
            apartmentId: template.apartmentId,
            creatorId: template.creatorId,
            description: `${template.description} (${formattedMonth})`,
            category: template.category,
            totalAmount: template.totalAmount,
            splitType: template.splitType,
            isRecurring: false,
            createdAt: nextDate,
          },
        });
        await tx.expenseParticipant.createMany({
          data: template.participants.map((p) => ({
            expenseId: newExpense.id,
            userId: p.userId,
            amountPaid: p.amountPaid,
            amountOwed: p.amountOwed,
          })),
        });
        nextDate = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 1);
        guard += 1;
      }
      await tx.expense.update({
        where: { id: template.id },
        data: { nextRecurringDate: nextDate },
      });
    }
  });

  revalidatePath("/dashboard");
  revalidatePath("/activity");
}

// Monthly summary as an in-app notification (no mail provider is configured by default)
export async function lazyTriggerMonthlySummaryEmail() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const apartment = membership.apartment;
  const now = new Date();

  const lastSent = apartment.lastSummarySent;
  const isDue = !lastSent || lastSent.getMonth() !== now.getMonth() || lastSent.getFullYear() !== now.getFullYear();
  if (!isDue) return;

  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const startOfPrevMonth = new Date(prevMonth.getFullYear(), prevMonth.getMonth(), 1);
  const endOfPrevMonth = new Date(prevMonth.getFullYear(), prevMonth.getMonth() + 1, 0, 23, 59, 59);

  const prevMonthExpenses = await prisma.expense.findMany({
    where: {
      apartmentId: apartment.id,
      isDeleted: false,
      isRecurring: false,
      createdAt: { gte: startOfPrevMonth, lte: endOfPrevMonth },
    },
    select: { totalAmount: true },
  });

  const totalCents = prevMonthExpenses.reduce((sum, e) => sum + e.totalAmount, 0);
  const monthName = prevMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const members = await prisma.apartmentMember.findMany({
    where: { apartmentId: apartment.id },
    select: { userId: true },
  });
  await prisma.notification.createMany({
    data: members.map((m) => ({
      userId: m.userId,
      apartmentId: apartment.id,
      type: "monthly_summary",
      title: `Monthly summary: ${monthName}`,
      body: `Total group spending in ${monthName} was ${formatCurrency(totalCents, apartment.currency)}.`,
      link: "/activity",
    })),
  });

  await prisma.apartment.update({
    where: { id: apartment.id },
    data: { lastSummarySent: now },
  });

  revalidatePath("/dashboard");
}

// Fetch who you owe (scoped to your apartment, settlements included)
export async function getPeopleYouOweAction(_userId?: string) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const { debts } = await getApartmentBalances(membership.apartmentId);

  const creditorIds = Array.from(new Set(debts.filter((d) => d.debtor === userId).map((d) => d.creditor)));
  const users = await prisma.user.findMany({
    where: { id: { in: creditorIds } },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      phone: true,
      venmoHandle: true,
      cashAppHandle: true,
      zelleHandle: true,
      upiId: true,
    },
  });

  return debts
    .filter((d) => d.debtor === userId)
    .map((d) => ({
      userId: d.creditor,
      amountOwed: d.amount,
      user: users.find((u) => u.id === d.creditor),
    }));
}

// Create Comment
export async function createCommentAction(expenseId: string, _userId: string, content: string) {
  const userId = await requireUserId();
  const text = (content || "").trim();
  if (!text) throw new Error("Comment content cannot be empty");
  if (text.length > 1000) throw new Error("Comment is too long (max 1000 characters).");

  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { apartmentId: true, creatorId: true, description: true },
  });
  if (!expense) throw new Error("Expense not found");
  await requireMembership(userId, expense.apartmentId);

  await prisma.comment.create({ data: { expenseId, userId, content: text } });

  if (expense.creatorId !== userId) {
    const commenter = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUser({
      userId: expense.creatorId,
      apartmentId: expense.apartmentId,
      type: "comment",
      title: "New comment",
      body: `${commenter?.name || "A roommate"} commented on "${expense.description}".`,
      link: `/expense/${expenseId}`,
    });
  }

  revalidatePath(`/expense/${expenseId}`);
}

// Edit Expense (with Edit History) — preserves the original split ratios
export async function updateExpenseAction(data: {
  id: string;
  editorId?: string;
  description: string;
  totalAmount: number;
  category?: string;
}) {
  const editorId = await requireUserId();
  assertValidAmount(data.totalAmount);
  const description = assertValidDescription(data.description);

  const existing = await prisma.expense.findUnique({
    where: { id: data.id },
    include: { participants: true },
  });
  if (!existing) throw new Error("Expense not found");
  await requireMembership(editorId, existing.apartmentId);

  const oldTotal = existing.totalAmount;
  const scale = (value: number) => (oldTotal > 0 ? Math.round((value * data.totalAmount) / oldTotal) : 0);
  let owed = existing.participants.map((p) => scale(p.amountOwed));
  let paid = existing.participants.map((p) => scale(p.amountPaid));
  const fixSum = (arr: number[]) => {
    const diff = data.totalAmount - arr.reduce((a, b) => a + b, 0);
    if (arr.length > 0) arr[0] += diff;
    return arr;
  };
  owed = fixSum(owed);
  paid = fixSum(paid);

  await prisma.$transaction(async (tx) => {
    await tx.expenseEditHistory.create({
      data: {
        expenseId: data.id,
        editorId,
        previousAmount: existing.totalAmount,
        previousDescription: existing.description,
      },
    });
    await tx.expense.update({
      where: { id: data.id },
      data: {
        description,
        totalAmount: data.totalAmount,
        ...(data.category ? { category: data.category.slice(0, 50) } : {}),
      },
    });
    for (let i = 0; i < existing.participants.length; i++) {
      await tx.expenseParticipant.update({
        where: { id: existing.participants[i].id },
        data: { amountPaid: paid[i], amountOwed: owed[i] },
      });
    }
  });

  revalidatePath(`/expense/${data.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/activity");
}

// Soft Delete Expense (creator or apartment admin only)
export async function softDeleteExpenseAction(expenseId: string) {
  const userId = await requireUserId();
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { apartmentId: true, creatorId: true },
  });
  if (!expense) throw new Error("Expense not found");
  const membership = await requireMembership(userId, expense.apartmentId);
  if (expense.creatorId !== userId && !membership.isAdmin) {
    throw new Error("Only the expense creator or an apartment admin can delete this expense.");
  }

  await prisma.expense.update({ where: { id: expenseId }, data: { isDeleted: true } });

  revalidatePath("/dashboard");
  revalidatePath("/activity");
}

// Fetch Split Templates (scoped to your apartment)
export async function getSplitTemplatesAction() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  return prisma.splitTemplate.findMany({
    where: { apartmentId: membership.apartmentId },
    orderBy: { createdAt: "desc" },
  });
}

// Create Split Template
export async function createSplitTemplateAction(data: {
  name: string;
  creatorId?: string;
  splits: { userId: string; percent: number }[];
}) {
  const creatorId = await requireUserId();
  const membership = await requireUserApartment(creatorId);
  const name = (data.name || "").trim();
  if (!name) throw new Error("Template name is required.");
  if (!data.splits || data.splits.length === 0) throw new Error("Template needs at least one split.");

  const memberIds = (
    await prisma.apartmentMember.findMany({
      where: { apartmentId: membership.apartmentId },
      select: { userId: true },
    })
  ).map((m) => m.userId);
  for (const s of data.splits) {
    if (!memberIds.includes(s.userId)) throw new Error("Template includes someone who is not in this apartment.");
    if (s.percent < 0 || s.percent > 100) throw new Error("Percentages must be between 0 and 100.");
  }
  const sum = data.splits.reduce((a, s) => a + s.percent, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error("Template percentages must add up to 100%.");

  return prisma.splitTemplate.create({
    data: {
      name,
      apartmentId: membership.apartmentId,
      creatorId,
      splits: JSON.stringify(data.splits),
    },
  });
}

export async function addRoommateAction(data: { name: string; email: string; imageUrl?: string }) {
  const currentUserId = await requireUserId();
  if (!data.name?.trim() || !data.email?.trim()) throw new Error("Name and Email are required");
  const email = data.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");

  const membership = await requireUserApartment(currentUserId);
  const apartment = await prisma.apartment.findUnique({
    where: { id: membership.apartmentId },
    include: { members: { select: { userId: true } } },
  });
  if (!apartment) throw new Error("Apartment not found");

  let user = await prisma.user.findUnique({ where: { email } });

  // FREE member cap (owner order 2026-12-04): block NEW adds at 3 members
  // before creating any phantom user. Existing members are never removed.
  const alreadyMember = user ? apartment.members.some((m) => m.userId === user!.id) : false;
  if (!alreadyMember && apartment.members.length >= maxMembers(apartment)) {
    return { error: MEMBER_LIMIT_ERROR };
  }

  if (!user) {
    // New roommate accounts get a random password nobody knows; they set their
    // own via "Forgot password" on the login page.
    const randomPassword = crypto.randomBytes(24).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);
    user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        isPhantom: true,
        password: hashedPassword,
        image: data.imageUrl || null,
      },
    });
    if (isMailConfigured()) {
      await sendMail({
        to: email,
        subject: "You've been added to a Rentify apartment",
        text: `Hi ${data.name.trim()},\n\nYou were added to the apartment "${apartment.name}" on Rentify.\nUse "Forgot password" on the sign-in page to set your password and log in.`,
      });
    }
  }

  const isMember = apartment.members.some((m) => m.userId === user!.id);
  if (!isMember) {
    await prisma.apartmentMember.create({
      data: { apartmentId: apartment.id, userId: user.id },
    });
  }

  revalidatePath("/roommates");
  revalidatePath("/dashboard");
}

export async function joinApartmentWithTokenAction(token: string, _userId?: string) {
  const userId = await requireUserId();

  const apartment = await prisma.apartment.findUnique({
    where: { inviteLinkToken: token },
    include: { members: { select: { userId: true } } },
  });
  if (!apartment) throw new Error("Invalid invite link token");
  if (apartment.inviteExpiresAt && apartment.inviteExpiresAt < new Date()) {
    throw new Error("This invite link has expired. Ask an admin for a new one.");
  }

  const isMember = apartment.members.some((m) => m.userId === userId);
  // FREE member cap (owner order 2026-12-04): invite joins blocked at 3 members.
  if (!isMember && apartment.members.length >= maxMembers(apartment)) {
    return { error: MEMBER_LIMIT_ERROR, apartmentId: apartment.id, apartmentName: apartment.name, alreadyMember: false };
  }
  if (!isMember) {
    await prisma.apartmentMember.create({
      data: { apartmentId: apartment.id, userId },
    });
    const joiner = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyApartmentMembers({
      apartmentId: apartment.id,
      actorId: userId,
      type: "member_joined",
      title: "New roommate joined",
      body: `${joiner?.name || "A new roommate"} joined ${apartment.name}.`,
      link: "/roommates",
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_APARTMENT_COOKIE, apartment.id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  revalidatePath("/dashboard");
  return { apartmentId: apartment.id, apartmentName: apartment.name, alreadyMember: isMember };
}

export async function rotateInviteTokenAction(apartmentId: string) {
  const userId = await requireUserId();
  await ensureApartmentAdmin(apartmentId);
  const membership = await requireMembership(userId, apartmentId);
  if (!membership.isAdmin) throw new Error("Only admins can rotate the invite link.");

  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.apartment.update({
    where: { id: apartmentId },
    data: { inviteLinkToken: token, inviteExpiresAt: expires },
  });
  revalidatePath("/roommates");
  return { token, expiresAt: expires.toISOString() };
}

export async function sendNudgeAction(_senderId: string, recipientId: string, amountCents: number) {
  const senderId = await requireUserId();
  const membership = await requireUserApartment(senderId);
  const apartmentId = membership.apartmentId;
  assertValidAmount(amountCents);
  await requireMembership(recipientId, apartmentId);

  const sender = await prisma.user.findUnique({ where: { id: senderId }, select: { name: true } });
  const recipient = await prisma.user.findUnique({
    where: { id: recipientId },
    select: { name: true, email: true },
  });
  if (!sender || !recipient) throw new Error("Users not found");

  const amountStr = formatCurrency(amountCents, membership.apartment.currency);

  await notifyUser({
    userId: recipientId,
    apartmentId,
    type: "nudge",
    title: "Settle-up reminder",
    body: `${sender.name || "A roommate"} nudged you to settle up ${amountStr}.`,
    link: "/settle",
  });

  // Email copy of the reminder when mail is configured (honest no-op otherwise).
  if (recipient.email && isMailConfigured()) {
    await sendMail({
      to: recipient.email,
      subject: `Rentify reminder: settle up ${amountStr}`,
      text: `Hi ${recipient.name || "there"},\n\n${sender.name || "A roommate"} reminded you to settle up ${amountStr} in ${membership.apartment.name}.\nOpen Rentify to settle: ${process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app"}/settle`,
    }).catch(() => undefined);
  }

  const latestExpense = await prisma.expense.findFirst({
    where: { apartmentId, isDeleted: false, isRecurring: false },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (latestExpense) {
    await prisma.comment.create({
      data: {
        expenseId: latestExpense.id,
        userId: senderId,
        content: `Friendly reminder to ${recipient.name || "roommate"}: please settle up ${amountStr}.`,
      },
    });
    revalidatePath(`/expense/${latestExpense.id}`);
  }

  revalidatePath("/dashboard");
}

/**
 * Plan changes. Upgrades require a real payment provider, which is not
 * configured yet — so upgrades are refused honestly instead of faking a
 * charge. Downgrades to FREE are allowed for apartment admins.
 */
export async function upgradeApartmentAction(apartmentId: string, plan: string) {
  const userId = await requireUserId();
  await ensureApartmentAdmin(apartmentId);
  const membership = await requireMembership(userId, apartmentId);
  if (!membership.isAdmin) throw new Error("Only admins can change the apartment plan.");

  if (plan !== "FREE") {
    throw new Error(
      "Plan upgrades happen through PayPal checkout in the app — they cannot be applied directly."
    );
  }

  await prisma.apartment.update({
    where: { id: apartmentId },
    data: { plan: "FREE", planExpiresAt: null, subscriptionStatus: null, currentPeriodEnd: null },
  });
  revalidatePath("/roommates");
  revalidatePath("/dashboard");
}

export async function createApartmentAction(name: string, _creatorId?: string) {
  const creatorId = await requireUserId();
  const trimmed = (name || "").trim();
  if (!trimmed) throw new Error("Apartment name is required");

  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const apartment = await prisma.apartment.create({
    data: {
      name: trimmed,
      inviteLinkToken: token,
      inviteExpiresAt: expires,
      // One-time 7-day free Premium trial for every NEW apartment (owner order
      // 2026-12-04). Apartments created before this have trialEndsAt = null.
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
      members: { create: { userId: creatorId, isAdmin: true } },
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_APARTMENT_COOKIE, apartment.id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  revalidatePath("/dashboard");
  revalidatePath("/roommates");
  return apartment;
}

export async function setActiveApartmentAction(apartmentId: string) {
  const userId = await requireUserId();
  await requireMembership(userId, apartmentId);
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_APARTMENT_COOKIE, apartmentId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/dashboard");
  revalidatePath("/roommates");
  revalidatePath("/activity");
  revalidatePath("/settle");
  return { ok: true as const };
}

export async function removeRoommateAction(apartmentId: string, userIdToRemove: string) {
  const currentUserId = await requireUserId();
  await ensureApartmentAdmin(apartmentId);
  const membership = await requireMembership(currentUserId, apartmentId);
  if (!membership.isAdmin) throw new Error("Only admins can remove roommates.");
  if (currentUserId === userIdToRemove) throw new Error("You cannot remove yourself from the apartment.");

  const { netBalances } = await getApartmentBalances(apartmentId);
  const balance = netBalances.get(userIdToRemove) ?? 0;
  if (balance !== 0) {
    const apartment = await prisma.apartment.findUnique({
      where: { id: apartmentId },
      select: { currency: true },
    });
    throw new Error(
      `Cannot remove roommate. Net balance must be exactly ${formatCurrency(0, apartment?.currency)} (Current balance: ${balance > 0 ? "+" : "-"}${formatCurrency(balance, apartment?.currency)})`
    );
  }

  await prisma.apartmentMember.delete({
    where: { apartmentId_userId: { apartmentId, userId: userIdToRemove } },
  });

  revalidatePath("/roommates");
  revalidatePath("/dashboard");
}

export async function updateRoommateProfileAction(
  userId: string,
  data: { name?: string; email?: string; phone?: string; imageUrl?: string }
) {
  const currentUserId = await requireUserId();
  if (!userId) throw new Error("User ID is required");

  if (userId !== currentUserId) {
    // Editing someone else requires being an admin of a shared apartment.
    const shared = await prisma.apartmentMember.findFirst({
      where: {
        userId: currentUserId,
        isAdmin: true,
        apartment: { members: { some: { userId } } },
      },
    });
    if (!shared) throw new Error("You can only edit your own profile, or a roommate's profile as an apartment admin.");
  }

  const email = data.email?.trim().toLowerCase();
  if (email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== userId) {
      throw new Error("This email is already in use by another user");
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      name: data.name?.trim() || undefined,
      email: email || undefined,
      phone: data.phone || null,
      image: data.imageUrl === undefined ? undefined : data.imageUrl || null,
    },
  });

  revalidatePath("/roommates");
  revalidatePath("/dashboard");
  revalidatePath("/profile");
}

export async function updateProfileAction(data: {
  name?: string;
  phone?: string;
  imageUrl?: string;
  venmoHandle?: string;
  cashAppHandle?: string;
  zelleHandle?: string;
  upiId?: string;
}) {
  const userId = await requireUserId();
  const cleanHandle = (v?: string) => {
    if (v === undefined) return undefined;
    const t = v.trim().replace(/^[@$]/, "").slice(0, 60);
    return t || null;
  };
  const cleanUpi = (v?: string) => {
    if (v === undefined) return undefined;
    const t = v.trim().slice(0, 60);
    if (t && !t.includes("@")) throw new Error("UPI ID must look like name@bank.");
    return t || null;
  };
  await prisma.user.update({
    where: { id: userId },
    data: {
      name: data.name?.trim() || undefined,
      phone: data.phone || null,
      image: data.imageUrl === undefined ? undefined : data.imageUrl || null,
      venmoHandle: cleanHandle(data.venmoHandle),
      cashAppHandle: cleanHandle(data.cashAppHandle),
      zelleHandle: data.zelleHandle === undefined ? undefined : data.zelleHandle.trim().slice(0, 80) || null,
      upiId: cleanUpi(data.upiId),
    },
  });
  revalidatePath("/profile");
  revalidatePath("/profile/account");
  revalidatePath("/dashboard");
  revalidatePath("/settle");
}

export async function updateApartmentSettingsAction(data: { currency: string }) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  await ensureApartmentAdmin(membership.apartmentId);
  const fresh = await requireMembership(userId, membership.apartmentId);
  if (!fresh.isAdmin) throw new Error("Only admins can change apartment settings.");
  const currency = (data.currency || "USD").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Currency must be a 3-letter code (e.g. USD, INR).");
  await prisma.apartment.update({
    where: { id: membership.apartmentId },
    data: { currency },
  });
  revalidatePath("/profile/account");
  revalidatePath("/dashboard");
}

export async function toggleAdminAction(apartmentId: string, targetUserId: string, makeAdmin: boolean) {
  const currentUserId = await requireUserId();
  await ensureApartmentAdmin(apartmentId);
  const currentMembership = await requireMembership(currentUserId, apartmentId);
  if (!currentMembership.isAdmin) throw new Error("Only admins can change roles.");
  if (currentUserId === targetUserId && !makeAdmin) {
    throw new Error("You cannot revoke your own admin status.");
  }

  await prisma.apartmentMember.update({
    where: { apartmentId_userId: { apartmentId, userId: targetUserId } },
    data: { isAdmin: makeAdmin },
  });

  revalidatePath("/roommates");
}

// ---------- Apartment members (for split UIs) ----------

export async function getApartmentMembersAction() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const members = await prisma.apartmentMember.findMany({
    where: { apartmentId: membership.apartmentId },
    include: { user: { select: { id: true, name: true, email: true, image: true } } },
    orderBy: { joinedAt: "asc" },
  });
  return {
    apartmentId: membership.apartmentId,
    currency: membership.apartment.currency,
    members: members.map((m) => ({
      userId: m.userId,
      isAdmin: m.isAdmin,
      user: m.user,
    })),
  };
}

// ---------- Registration ----------

export async function registerAction(name: string, email: string, password: string) {
  // Errors are returned, not thrown: Next.js masks thrown server-action
  // error messages in production builds.
  const cleanName = (name || "").trim();
  const normalized = (email || "").trim().toLowerCase();
  if (!cleanName) return { ok: false as const, error: "Please enter your full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { ok: false as const, error: "Enter a valid email address." };
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false as const, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  // Throttle sign-up attempts per email (5 / 10 minutes).
  if (!checkRateLimit(`register:${normalized}`, 5, 10 * 60 * 1000)) {
    return { ok: false as const, error: "Too many sign-up attempts. Please try again later." };
  }

  const existing = await prisma.user.findUnique({ where: { email: normalized } });
  const hashed = await bcrypt.hash(password, 10);

  if (existing) {
    if (!existing.isPhantom) {
      return { ok: false as const, error: "An account with this email already exists. Please sign in." };
    }
    // Phantom claim (audit P1 fix): never set a password for an email
    // without proof of ownership — anyone who knows an admin-added
    // roommate's email could otherwise take over the account (membership
    // + balance history). Email a set-password link instead, using the
    // same token machinery as password reset; resetPasswordAction sets
    // the password and clears isPhantom once the link is used.
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await prisma.verificationToken.deleteMany({ where: { identifier: normalized } });
    await prisma.verificationToken.create({
      data: { identifier: normalized, token: tokenHash, expires: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    });
    const base = process.env.NEXTAUTH_URL || "https://roomexpense-seven.vercel.app";
    const link = `${base}/reset-password?token=${rawToken}&email=${encodeURIComponent(normalized)}`;
    const sent = await sendMail({
      to: normalized,
      subject: "Set your Rentify password",
      text: `Hi,\n\nA roommate added this email to a Rentify apartment. Use this link within 1 hour to set your password and activate your account:\n${link}\n\nIf you did not expect this, ignore this email.`,
    });
    if (!sent) {
      return {
        ok: false as const,
        error:
          "This email was added by a roommate, but we couldn't send the activation email right now. Please try again later or ask your apartment admin for help.",
      };
    }
    return { ok: true as const, claimed: false, verificationSent: true };
  }

  await prisma.user.create({
    data: { name: cleanName, email: normalized, password: hashed },
  });
  return { ok: true as const, claimed: false };
}

// ---------- Password reset & change ----------

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export async function requestPasswordResetAction(email: string) {
  const normalized = (email || "").trim().toLowerCase();
  // Always return the same message to avoid account enumeration.
  const generic = { ok: true as const };
  if (!normalized) return generic;
  if (!checkRateLimit(`pwreset:${normalized}`, 5, 60 * 60 * 1000)) return generic;

  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } });
  if (!user) return generic;

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  await prisma.verificationToken.deleteMany({ where: { identifier: normalized } });
  await prisma.verificationToken.create({
    data: { identifier: normalized, token: tokenHash, expires: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
  });

  const base = process.env.NEXTAUTH_URL || "https://roomexpense-seven.vercel.app";
  const link = `${base}/reset-password?token=${rawToken}&email=${encodeURIComponent(normalized)}`;
  await sendMail({
    to: normalized,
    subject: "Reset your Rentify password",
    text: `Hi,\n\nUse this link within 1 hour to reset your Rentify password:\n${link}\n\nIf you did not request this, ignore this email.`,
  });
  return generic;
}

export async function resetPasswordAction(email: string, token: string, newPassword: string) {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized || !token) throw new Error("Invalid reset link.");
  if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const record = await prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier: normalized, token: tokenHash } },
  });
  if (!record || record.expires < new Date()) {
    throw new Error("This reset link is invalid or has expired. Request a new one.");
  }
  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } });
  if (!user) throw new Error("This reset link is invalid or has expired. Request a new one.");

  const hashed = await bcrypt.hash(newPassword, 10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password: hashed, isPhantom: false } }),
    prisma.verificationToken.deleteMany({ where: { identifier: normalized } }),
  ]);
  return { ok: true as const };
}

export async function changePasswordAction(currentPassword: string, newPassword: string) {
  const userId = await requireUserId();
  if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password: true } });
  if (!user?.password) throw new Error("This account does not use a password.");
  const ok = await bcrypt.compare(currentPassword || "", user.password);
  if (!ok) throw new Error("Current password is incorrect.");
  const hashed = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: userId }, data: { password: hashed, isPhantom: false } });
  return { ok: true as const };
}

// ---------- Notifications ----------

export async function getNotificationsAction() {
  const userId = await requireUserId();
  const items = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const unread = items.filter((n) => !n.isRead).length;
  return {
    unread,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationsReadAction() {
  const userId = await requireUserId();
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return { ok: true as const };
}

// ---------- Security deposits (Premium) ----------

export async function getDepositsAction() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const deposits = await prisma.securityDeposit.findMany({
    where: { apartmentId: membership.apartmentId },
    include: { user: { select: { id: true, name: true, image: true } } },
    orderBy: { createdAt: "desc" },
  });
  return {
    isPremium: effectivePlan(membership.apartment) === "PREMIUM",
    deposits: deposits.map((d) => ({
      id: d.id,
      userId: d.userId,
      userName: d.user.name || "Roommate",
      amount: d.amount,
      paidDate: d.paidDate.toISOString(),
      returnedDate: d.returnedDate ? d.returnedDate.toISOString() : null,
      notes: d.notes,
    })),
  };
}

export async function addDepositAction(data: { userId: string; amount: number; paidDate?: string; notes?: string }) {
  const currentUserId = await requireUserId();
  const membership = await requireUserApartment(currentUserId);
  assertPremium(membership.apartment, "Security-deposit tracking");
  assertValidAmount(data.amount);
  await requireMembership(data.userId, membership.apartmentId);
  const paidDate = data.paidDate ? new Date(data.paidDate) : new Date();
  if (Number.isNaN(paidDate.getTime())) throw new Error("Invalid paid date.");
  await prisma.securityDeposit.create({
    data: {
      apartmentId: membership.apartmentId,
      userId: data.userId,
      amount: data.amount,
      paidDate,
      notes: data.notes?.trim().slice(0, 200) || null,
    },
  });
  revalidatePath("/roommates");
}

export async function markDepositReturnedAction(depositId: string) {
  const currentUserId = await requireUserId();
  const membership = await requireUserApartment(currentUserId);
  const deposit = await prisma.securityDeposit.findUnique({ where: { id: depositId } });
  if (!deposit || deposit.apartmentId !== membership.apartmentId) throw new Error("Deposit not found.");
  await prisma.securityDeposit.update({
    where: { id: depositId },
    data: { returnedDate: deposit.returnedDate ? null : new Date() },
  });
  revalidatePath("/roommates");
}

export async function deleteDepositAction(depositId: string) {
  const currentUserId = await requireUserId();
  const membership = await requireUserApartment(currentUserId);
  const deposit = await prisma.securityDeposit.findUnique({ where: { id: depositId } });
  if (!deposit || deposit.apartmentId !== membership.apartmentId) throw new Error("Deposit not found.");
  await prisma.securityDeposit.delete({ where: { id: depositId } });
  revalidatePath("/roommates");
}

// ---------- Shared grocery list ----------

export async function getGroceryItemsAction() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const items = await prisma.groceryItem.findMany({
    where: { apartmentId: membership.apartmentId },
    include: { addedBy: { select: { id: true, name: true } } },
    orderBy: [{ done: "asc" }, { createdAt: "desc" }],
  });
  return {
    apartmentName: membership.apartment.name,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      qty: i.qty,
      done: i.done,
      addedByName: i.addedBy.name || "Roommate",
      createdAt: i.createdAt.toISOString(),
    })),
  };
}

export async function addGroceryItemAction(data: { name: string; qty?: string }) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const name = (data.name || "").trim().slice(0, 120);
  if (!name) throw new Error("Item name is required.");
  await prisma.groceryItem.create({
    data: {
      apartmentId: membership.apartmentId,
      name,
      qty: data.qty?.trim().slice(0, 40) || null,
      addedById: userId,
    },
  });
  revalidatePath("/grocery");
}

export async function toggleGroceryItemAction(itemId: string) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const item = await prisma.groceryItem.findUnique({ where: { id: itemId } });
  if (!item || item.apartmentId !== membership.apartmentId) throw new Error("Item not found.");
  await prisma.groceryItem.update({ where: { id: itemId }, data: { done: !item.done } });
  revalidatePath("/grocery");
}

export async function deleteGroceryItemAction(itemId: string) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  const item = await prisma.groceryItem.findUnique({ where: { id: itemId } });
  if (!item || item.apartmentId !== membership.apartmentId) throw new Error("Item not found.");
  await prisma.groceryItem.delete({ where: { id: itemId } });
  revalidatePath("/grocery");
}

export async function clearDoneGroceryItemsAction() {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  await prisma.groceryItem.deleteMany({ where: { apartmentId: membership.apartmentId, done: true } });
  revalidatePath("/grocery");
}

// ---------- CSV import (Premium) ----------

export async function importExpensesAction(rows: {
  description: string;
  amountCents: number;
  payerName?: string | null;
  participantNames?: string[];
  date?: string | null;
}[]) {
  const userId = await requireUserId();
  const membership = await requireUserApartment(userId);
  assertPremium(membership.apartment, "CSV import");
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("No rows to import.");
  if (rows.length > 500) throw new Error("Too many rows (max 500 per import).");

  const members = await prisma.apartmentMember.findMany({
    where: { apartmentId: membership.apartmentId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { joinedAt: "asc" },
  });
  const byName = new Map<string, string>();
  for (const m of members) {
    if (m.user.name) {
      const full = m.user.name.trim().toLowerCase();
      byName.set(full, m.userId);
      // Splitwise exports often use first names only — match those too
      // (only when unambiguous within this apartment).
      const first = full.split(/\s+/)[0];
      if (first && first !== full && !byName.has(first)) byName.set(first, m.userId);
      else if (first && byName.get(first) !== m.userId) byName.delete(first);
    }
    if (m.user.email) byName.set(m.user.email.trim().toLowerCase(), m.userId);
  }
  const allIds = members.map((m) => m.userId);

  let imported = 0;
  const failed: { description: string; reason: string }[] = [];

  for (const row of rows) {
    try {
      assertValidAmount(row.amountCents);
      const description = assertValidDescription(row.description);
      const payerId = row.payerName ? byName.get(row.payerName.trim().toLowerCase()) : userId;
      if (!payerId) {
        failed.push({ description, reason: `Payer "${row.payerName}" is not a member of this apartment.` });
        continue;
      }
      let participantIds = allIds;
      if (row.participantNames && row.participantNames.length > 0) {
        const mapped = row.participantNames.map((n) => byName.get(n.trim().toLowerCase()));
        if (mapped.some((id) => !id)) {
          failed.push({ description, reason: "A participant name does not match any apartment member." });
          continue;
        }
        participantIds = Array.from(new Set(mapped as string[]));
      }
      const owed = splitEqual(row.amountCents, participantIds.length);
      const rowISO = row.date ? parseDateToISO(row.date) : null;
      await prisma.$transaction(async (tx) => {
        const created = await tx.expense.create({
          data: {
            apartmentId: membership.apartmentId,
            creatorId: payerId,
            description,
            category: "Imported",
            totalAmount: row.amountCents,
            splitType: "EQUAL",
            expenseDate: rowISO ? new Date(`${rowISO}T12:00:00.000Z`) : null,
          },
        });
        await tx.expenseParticipant.createMany({
          data: participantIds.map((uid, i) => ({
            expenseId: created.id,
            userId: uid,
            amountPaid: uid === payerId ? row.amountCents : 0,
            amountOwed: owed[i],
          })),
        });
      });
      imported += 1;
    } catch (err) {
      failed.push({
        description: row.description || "(no description)",
        reason: err instanceof Error ? err.message : "Import failed for this row.",
      });
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/activity");
  return { imported, failed };
}

// ---------- Account deletion (trust) ----------

/**
 * Delete-account flow. The user row is anonymized (name/email/password/photo
 * and payment handles wiped, marked phantom) and all memberships, sessions
 * and push subscriptions are removed, so shared apartment history stays sane
 * for the remaining roommates. The person can never sign in again with the
 * old credentials; the email becomes free for a fresh sign-up.
 */
export async function deleteAccountAction() {
  const userId = await requireUserId();
  await prisma.$transaction([
    prisma.pushSubscription.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.account.deleteMany({ where: { userId } }),
    prisma.apartmentMember.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        name: "Former roommate",
        email: null,
        password: null,
        phone: null,
        image: null,
        emailVerified: null,
        isPhantom: true,
        venmoHandle: null,
        cashAppHandle: null,
        zelleHandle: null,
        upiId: null,
      },
    }),
  ]);
  return { ok: true as const };
}
