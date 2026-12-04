"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Receipt, Pizza, Utensils, Droplet, Landmark, ShoppingCart, MessageCircle } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { formatCurrency } from "@/lib/format";

export type ActivityItem = {
  type: "expense" | "settlement" | "comment";
  date: string; // ISO
  id: string;
  // expense
  description?: string;
  totalAmount?: number;
  creatorId?: string;
  // settlement
  amount?: number;
  payerId?: string;
  payeeId?: string;
  note?: string | null;
  // comment
  content?: string;
  userId?: string;
  expenseId?: string;
  expenseDescription?: string;
};

type ActivityUser = { id: string; name: string | null; email: string | null; image: string | null };

const FILTERS = [
  { id: "all", label: "All" },
  { id: "expense", label: "Expenses" },
  { id: "settlement", label: "Payments" },
  { id: "comment", label: "Comments" },
] as const;

function getIconData(description: string) {
  const desc = description.toLowerCase();
  if (desc.includes("pizza") || desc.includes("night")) return Pizza;
  if (desc.includes("dinner") || desc.includes("food") || desc.includes("party")) return Utensils;
  if (desc.includes("water") || desc.includes("bill") || desc.includes("wifi")) return Droplet;
  if (desc.includes("rent") || desc.includes("management") || desc.includes("deposit")) return Landmark;
  return ShoppingCart;
}

export function ActivityClient({
  items,
  users,
  currentUserId,
  currency,
}: {
  items: ActivityItem[];
  users: ActivityUser[];
  currentUserId: string;
  currency: string;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const filtered = filter === "all" ? items : items.filter((i) => i.type === filter);

  const todayStr = new Date().toDateString();
  const yesterdayStr = new Date(Date.now() - 86400000).toDateString();
  const groups: { label: string; items: ActivityItem[] }[] = [
    { label: "TODAY", items: [] },
    { label: "YESTERDAY", items: [] },
    { label: "PAST ACTIVITIES", items: [] },
  ];
  for (const item of filtered) {
    const s = new Date(item.date).toDateString();
    if (s === todayStr) groups[0].items.push(item);
    else if (s === yesterdayStr) groups[1].items.push(item);
    else groups[2].items.push(item);
  }

  const userById = (id?: string) => users.find((u) => u.id === id);
  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  const renderItem = (item: ActivityItem) => {
    if (item.type === "expense") {
      const creator = userById(item.creatorId);
      const isPaidByMe = item.creatorId === currentUserId;
      const IconComp = getIconData(item.description || "");
      return (
        <Link
          key={item.id}
          href={`/expense/${item.id}`}
          className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-3 flex items-center justify-between gap-3 hover:bg-[#1f2122] transition-colors text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="relative h-[42px] w-[42px] bg-[#82d0ad]/10 rounded-[14px] flex items-center justify-center shrink-0">
              <IconComp className="h-5 w-5 text-[#82d0ad]" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-zinc-150 text-[13px] leading-tight truncate">{item.description}</p>
              <p className="text-[10px] text-zinc-500 font-medium mt-0.5">Paid by {isPaidByMe ? "You" : (creator?.name || "Roommate")}</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className={`text-base font-black ${isPaidByMe ? "text-[#82d0ad]" : "text-zinc-200"}`}>
              {isPaidByMe ? "+" : "-"}{formatCurrency(item.totalAmount ?? 0, currency)}
            </p>
            <p className="text-[9px] text-zinc-500 mt-0.5">{timeOf(item.date)}</p>
          </div>
        </Link>
      );
    }

    if (item.type === "settlement") {
      const payer = userById(item.payerId);
      const isPaidByMe = item.payerId === currentUserId;
      return (
        <div
          key={item.id}
          className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-3 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="relative h-[42px] w-[42px] bg-[#82d0ad]/10 rounded-[14px] flex items-center justify-center shrink-0">
              <ArrowUpRight className="h-5 w-5 text-[#82d0ad]" />
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-zinc-150 text-[13px] leading-tight truncate">Settle Up Payment</p>
              <p className="text-[10px] text-zinc-550 mt-0.5 truncate">
                {isPaidByMe ? "Paid by You" : `Paid by ${payer?.name || "Roommate"}`}{item.note ? ` • ${item.note}` : ""}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className={`text-base font-black ${!isPaidByMe ? "text-[#82d0ad]" : "text-zinc-200"}`}>
              {!isPaidByMe ? "+" : "-"}{formatCurrency(item.amount ?? 0, currency)}
            </p>
            <p className="text-[9px] text-zinc-550 mt-0.5">{timeOf(item.date)}</p>
          </div>
        </div>
      );
    }

    // comment
    const author = userById(item.userId);
    return (
      <Link
        key={item.id}
        href={`/expense/${item.expenseId}`}
        className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-3 flex gap-3 hover:bg-[#1f2122] transition-colors text-left"
      >
        <div className="relative shrink-0">
          <Avatar className="h-[38px] w-[38px] border border-zinc-800 overflow-hidden relative">
            <SafeAvatarImage src={author?.image} alt={author?.name || "Roommate"} />
          </Avatar>
          <span className="absolute -right-1 -bottom-1 h-5 w-5 rounded-[8px] bg-[#181a1b] border border-zinc-800 flex items-center justify-center">
            <MessageCircle className="h-3 w-3 text-zinc-400" />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-zinc-300 leading-snug">
            <b className="font-extrabold text-zinc-150">{item.userId === currentUserId ? "You" : (author?.name || "Roommate")}</b>{" "}
            commented on <b className="font-extrabold text-zinc-150">{item.expenseDescription}</b>
          </p>
          <div className="mt-2 px-2.5 py-2 rounded-[12px] bg-[#1e2021] text-xs text-zinc-400 truncate">
            &ldquo;{item.content}&rdquo;
          </div>
          <p className="text-[9px] text-zinc-500 mt-1.5">{timeOf(item.date)}</p>
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter chips (v0 pattern) */}
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5" role="tablist" aria-label="Activity filter">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`flex-none h-8 px-3.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                active
                  ? "bg-[#82d0ad] text-zinc-950 border-[#82d0ad]"
                  : "bg-[#181a1b] text-zinc-300 border-zinc-900 hover:border-zinc-700"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {groups.map(
        (group) =>
          group.items.length > 0 && (
            <div key={group.label} className="space-y-3">
              <h3 className="text-[9px] font-extrabold text-zinc-500 uppercase tracking-[0.2em] text-left">
                {group.label}
              </h3>
              {group.items.map(renderItem)}
            </div>
          )
      )}

      {filtered.length === 0 && (
        <div className="text-center py-10 space-y-2">
          <p className="text-sm text-zinc-550 italic">No activity recorded this month.</p>
        </div>
      )}

      {/* End of history */}
      <div className="border border-dashed border-zinc-850 rounded-[24px] p-8 text-center bg-[#0c0e0e] my-4 select-none">
        <h4 className="text-zinc-700 font-extrabold text-xl tracking-[0.15em] uppercase">history</h4>
        <p className="text-[10px] text-zinc-550 mt-1 leading-relaxed">End of history for this month</p>
      </div>
    </div>
  );
}
