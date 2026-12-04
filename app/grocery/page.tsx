"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, ShoppingCart, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  getGroceryItemsAction,
  addGroceryItemAction,
  toggleGroceryItemAction,
  deleteGroceryItemAction,
  clearDoneGroceryItemsAction,
} from "@/app/actions";
import { actionErrorMessage } from "@/lib/action-error";

type Item = {
  id: string;
  name: string;
  qty: string | null;
  done: boolean;
  addedByName: string;
  createdAt: string;
};

export default function GroceryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [apartmentName, setApartmentName] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const data = await getGroceryItemsAction();
      setItems(data.items);
      setApartmentName(data.apartmentName);
    } catch {
      toast.error("Could not load the grocery list.");
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // light polling so roommates' adds show up
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await addGroceryItemAction({ name, qty: qty || undefined });
      setName("");
      setQty("");
      await load();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not add item."));
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (id: string) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
    try {
      await toggleGroceryItemAction(id);
    } catch {
      await load();
    }
  };

  const handleDelete = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    try {
      await deleteGroceryItemAction(id);
    } catch {
      await load();
    }
  };

  const handleClearDone = async () => {
    try {
      await clearDoneGroceryItemsAction();
      await load();
    } catch (err: any) {
      toast.error(actionErrorMessage(err, "Could not clear items."));
    }
  };

  const doneCount = items.filter((i) => i.done).length;

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <div>
          <span className="font-extrabold text-white text-base tracking-wide">Grocery List</span>
          {apartmentName && <p className="text-[9px] text-zinc-500 font-medium">{apartmentName}</p>}
        </div>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-5 text-left overflow-y-auto">
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add an item…"
            className="h-12 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-100 flex-1"
          />
          <Input
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="Qty"
            className="h-12 w-20 bg-[#181a1b] border-zinc-900 rounded-xl text-zinc-100"
          />
          <button
            type="submit"
            disabled={busy || !name.trim()}
            aria-label="Add item"
            className="h-12 w-12 bg-[#82d0ad] hover:bg-[#71bda0] text-zinc-950 rounded-xl flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        {items.length === 0 ? (
          <div className="bg-[#181a1b] border border-zinc-900 border-dashed rounded-[20px] p-8 text-center text-zinc-500 flex flex-col items-center gap-3">
            <ShoppingCart className="h-6 w-6 text-[#82d0ad]" />
            <p className="text-xs font-medium">The list is empty. Add the first item above.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 bg-[#181a1b] border border-zinc-900 rounded-xl px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleToggle(item.id)}
                  aria-label={item.done ? "Mark not done" : "Mark done"}
                  className={`h-6 w-6 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                    item.done ? "bg-[#82d0ad] border-[#82d0ad] text-zinc-950" : "border-zinc-700 text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-bold truncate ${item.done ? "text-zinc-550 line-through" : "text-zinc-150"}`}>
                    {item.name}
                    {item.qty ? <span className="text-zinc-500 font-medium"> × {item.qty}</span> : null}
                  </p>
                  <p className="text-[9px] text-zinc-600">Added by {item.addedByName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete item"
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {doneCount > 0 && (
          <button
            type="button"
            onClick={handleClearDone}
            className="w-full h-11 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 font-bold rounded-xl text-xs cursor-pointer"
          >
            Clear {doneCount} checked item{doneCount === 1 ? "" : "s"}
          </button>
        )}
      </div>
    </div>
  );
}
