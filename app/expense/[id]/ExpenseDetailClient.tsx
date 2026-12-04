"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Trash2, Edit2, MessageSquare, Clock, Paperclip, Check, AlertTriangle, Send } from "lucide-react";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createCommentAction, updateExpenseAction, softDeleteExpenseAction } from "@/app/actions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { actionErrorMessage } from "@/lib/action-error";

// Format cents to dollars
const formatCurrency = (cents: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Math.abs(cents) / 100);
};

function ReceiptImage({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="rounded-2xl border border-zinc-900 bg-[#181a1b] p-4 text-center">
        <p className="text-xs text-zinc-400">Receipt image could not be loaded.</p>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-block mt-2 text-xs font-bold text-[#82d0ad] hover:text-[#71bda0]"
        >
          Open receipt link
        </a>
      </div>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block rounded-2xl border border-zinc-900 bg-[#181a1b] p-3"
      title="Tap to view full receipt"
    >
      <span className="block rounded-xl overflow-hidden bg-[#0c0e0e]">
        <img
          loading="lazy"
          src={url}
          alt="Receipt"
          onError={() => setFailed(true)}
          className="w-full max-h-[480px] object-contain mx-auto"
        />
      </span>
      <span className="block text-center text-[10px] font-bold text-[#82d0ad] mt-2.5 uppercase tracking-widest">
        Tap to view full receipt
      </span>
    </a>
  );
}

export default function ExpenseDetailClient({ expense, currentUserId, users, hasSettlements = false }: { expense: any; currentUserId: string; users: any[]; hasSettlements?: boolean }) {
  const router = useRouter();
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editDescription, setEditDescription] = useState(expense.description);
  const [editAmountStr, setEditAmountStr] = useState((expense.totalAmount / 100).toFixed(2));
  const [editLoading, setEditLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || commentLoading) return;

    setCommentLoading(true);
    try {
      await createCommentAction(expense.id, currentUserId, commentText);
      setCommentText("");
      toast.success("Comment added!");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Failed to post comment"));
    } finally {
      setCommentLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!editDescription.trim() || !editAmountStr || editLoading) return;

    setEditLoading(true);
    const amountCents = Math.round(parseFloat(editAmountStr) * 100);

    try {
      await updateExpenseAction({
        id: expense.id,
        editorId: currentUserId,
        description: editDescription,
        totalAmount: amountCents,
      });
      toast.success("Expense updated!");
      setEditOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Failed to edit expense"));
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (deleteLoading) return;

    setDeleteLoading(true);
    try {
      await softDeleteExpenseAction(expense.id);
      toast.success("Expense deleted");
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Failed to delete expense"));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-dvh bg-[#0c0e0e] text-zinc-50 relative pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-6 sm:p-6">
        <button onClick={() => router.push("/dashboard")} aria-label="Back" className="p-2 rounded-full hover:bg-zinc-900 transition-colors cursor-pointer">
          <ArrowLeft className="h-6 w-6 text-zinc-400" />
        </button>
        <span className="font-bold text-zinc-100 tracking-wider">Expense Details</span>
        <div className="flex gap-2">
          {/* Edit Modal Button */}
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger aria-label="Edit expense" className="p-2 rounded-full hover:bg-zinc-900 transition-colors cursor-pointer outline-none">
              <Edit2 className="h-5 w-5 text-zinc-400" />
            </DialogTrigger>
            <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl">
              <DialogHeader>
                <DialogTitle>Edit Expense</DialogTitle>
              </DialogHeader>
              {hasSettlements && (
                <p className="text-xs font-semibold text-[#ef9a86] bg-[#ef9a86]/10 rounded-xl px-3 py-2">
                  Heads up: settlements already exist in this apartment. Changing this amount will change balances — someone who already paid may end up being owed money back.
                </p>
              )}
              <div className="space-y-4 py-4">
                <div>
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="description">Description</label>
                  <Input id="description" 
                    value={editDescription}
                    onChange={e => setEditDescription(e.target.value)}
                    className="bg-[#0c0e0e] border-zinc-850 focus-visible:ring-[#82d0ad]/50"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest block mb-2" htmlFor="amount">Amount ($)</label>
                  <Input id="amount" 
                    type="number"
                    step="0.01"
                    value={editAmountStr}
                    onChange={e => setEditAmountStr(e.target.value)}
                    className="bg-[#0c0e0e] border-zinc-850 focus-visible:ring-[#82d0ad]/50"
                  />
                </div>
                <Button 
                  onClick={handleEdit}
                  disabled={editLoading}
                  className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-bold"
                >
                  {editLoading ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Delete Modal Button */}
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger aria-label="Delete expense" className="p-2 rounded-full hover:bg-zinc-900 transition-colors cursor-pointer outline-none">
              <Trash2 className="h-5 w-5 text-zinc-400" />
            </DialogTrigger>
            <DialogContent className="bg-zinc-900 border-zinc-800 text-zinc-50 max-w-[90%] rounded-2xl">
              <DialogHeader className="items-center text-center">
                <div className="h-12 w-12 bg-red-500/10 rounded-full flex items-center justify-center mb-2">
                  <AlertTriangle className="h-6 w-6 text-red-500" />
                </div>
                <DialogTitle>Are you sure?</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2 text-center">
                <p className="text-sm text-zinc-400">
                  This will soft-delete the expense. It will no longer calculate into roommate balances.
                </p>
                {hasSettlements && (
                  <p className="text-xs font-semibold text-[#ef9a86] bg-[#ef9a86]/10 rounded-xl px-3 py-2">
                    Heads up: settlements already exist in this apartment. Deleting this expense will change balances — someone who already paid may end up being owed money back.
                  </p>
                )}
                <div className="flex gap-3 pt-2">
                  <Button 
                    variant="outline"
                    onClick={() => setDeleteOpen(false)}
                    className="flex-1 bg-[#0c0e0e] border-zinc-800 hover:bg-zinc-900 text-zinc-100"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleDelete}
                    disabled={deleteLoading}
                    className="flex-1 bg-red-500 hover:bg-red-650 text-white font-bold"
                  >
                    {deleteLoading ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Main Info */}
      <div className="px-3 py-6 sm:p-6 text-center bg-[#181a1b]/40 border-b border-zinc-900">
        <h1 className="text-4xl font-black tracking-tight text-zinc-100 mb-1">
          {formatCurrency(expense.totalAmount)}
        </h1>
        <p className="text-xl font-bold text-zinc-300">{expense.description}</p>
        <p className="text-xs text-zinc-500 mt-2 font-medium">
          Paid by <span className="text-zinc-300 font-bold">{expense.creator.name}</span> on {new Date(expense.expenseDate ?? expense.createdAt).toLocaleDateString()}
        </p>
      </div>

      {/* Splits */}
      <div className="px-3 py-6 sm:p-6 border-b border-zinc-900">
        <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">How it's split</h3>
        <div className="space-y-3">
          {expense.participants.map((p: any) => (
            <div key={p.id} className="flex justify-between items-center bg-[#181a1b] p-3.5 rounded-xl border border-zinc-900">
              <span className="font-semibold text-zinc-200">{p.user.name}</span>
              <div className="text-right">
                <p className="text-sm text-zinc-400">Owed: {formatCurrency(p.amountOwed)}</p>
                <p className="text-[10px] text-zinc-500">Paid: {formatCurrency(p.amountPaid)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Receipt Image Rendering — themed card, full receipt visible (no crop) */}
      {expense.receiptUrl && (
        <div className="px-3 py-6 sm:p-6 border-b border-zinc-900">
          <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
            <Paperclip className="h-4 w-4 text-[#82d0ad]" /> Attached Receipt
          </h3>
          <ReceiptImage url={expense.receiptUrl} />
        </div>
      )}

      {/* Comments — Option B (Chat Style, owner-picked 2026-12-04) */}
      <div className="px-3 py-6 sm:p-6 border-b border-zinc-900">
        <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-1.5">
          <MessageSquare className="h-4 w-4 text-[#82d0ad]" /> Comments
        </h3>

        <div className="space-y-4 mb-6">
          {expense.comments.length === 0 ? (
            <p className="text-xs text-zinc-500 italic py-2">No comments yet. Start a discussion!</p>
          ) : (
            expense.comments.map((c: any) => {
              const mine = c.userId === currentUserId;
              return (
                <div key={c.id} className={`flex gap-2.5 items-end ${mine ? "flex-row-reverse" : ""}`}>
                  <span className="h-8 w-8 rounded-full border border-zinc-800 overflow-hidden shrink-0 block">
                    <SafeAvatarImage src={c.user?.image} alt={c.user?.name || "Roommate"} iconClassName="h-3.5 w-3.5 text-[#82d0ad]" />
                  </span>
                  <div className={`max-w-[80%] px-3.5 py-2.5 text-sm border ${
                    mine
                      ? "bg-[#1d2b24] border-[#2a4436] text-zinc-100 rounded-2xl rounded-br-[4px]"
                      : "bg-[#181a1b] border-[#24272a] text-zinc-150 rounded-2xl rounded-bl-[4px]"
                  }`}>
                    <p className="text-[11px] font-bold text-[#82d0ad] mb-0.5 flex items-baseline gap-1.5">
                      <span>{mine ? "You" : c.user?.name || "Roommate"}</span>
                      <span className="font-medium text-zinc-500">
                        {new Date(c.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </span>
                    </p>
                    <p className="leading-relaxed break-words">{c.content}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleAddComment} className="flex gap-2 items-center">
          <Input
            placeholder="Write a comment..."
            value={commentText}
            onChange={e => setCommentText(e.target.value)}
            className="flex-1 h-[42px] bg-[#181a1b] border-zinc-900 focus-visible:ring-[#82d0ad]/50 rounded-full px-4 text-sm text-zinc-150 placeholder:text-zinc-600"
          />
          <button
            type="submit"
            aria-label="Send comment"
            disabled={commentLoading || !commentText.trim()}
            className="h-[42px] w-[42px] shrink-0 rounded-full bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </form>
      </div>

      {/* Audit Trail / Edit History */}
      <div className="px-3 py-6 sm:p-6">
        <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-1.5">
          <Clock className="h-4 w-4" /> Edit History (Audit Trail)
        </h3>
        
        {expense.editHistories.length === 0 ? (
          <p className="text-xs text-zinc-500 italic">No edits recorded for this expense.</p>
        ) : (
          <div className="relative border-l-2 border-zinc-850 ml-2 pl-4 space-y-5">
            {expense.editHistories.map((h: any) => (
              <div key={h.id} className="relative text-xs">
                {/* Timeline dot */}
                <div className="absolute h-3.5 w-3.5 bg-zinc-800 border-2 border-[#0c0e0e] rounded-full -left-[23px] top-0.5" />
                <p className="font-semibold text-zinc-300">Edited by {h.editor.name}</p>
                <p className="text-zinc-500 text-[10px]">{new Date(h.createdAt).toLocaleString()}</p>
                <div className="mt-1.5 bg-[#181a1b]/60 p-2.5 rounded-lg border border-zinc-900 space-y-0.5 text-zinc-400 text-left">
                  <p>Previous desc: <span className="text-zinc-200">"{h.previousDescription}"</span></p>
                  <p>Previous amount: <span className="text-zinc-200">{formatCurrency(h.previousAmount)}</span></p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
