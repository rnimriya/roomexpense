"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { splitRentEqual } from "@/lib/rent-split";

type Person = { id: number; name: string; items: string };
let nextId = 4;

export function BillSplitCalculator() {
  const [mode, setMode] = useState<"EQUAL" | "ITEMIZED">("EQUAL");
  const [total, setTotal] = useState("120");
  const [taxPct, setTaxPct] = useState("8");
  const [tipPct, setTipPct] = useState("18");
  const [people, setPeople] = useState<Person[]>([
    { id: 1, name: "Person 1", items: "" },
    { id: 2, name: "Person 2", items: "" },
    { id: 3, name: "Person 3", items: "" },
  ]);

  const results = useMemo(() => {
    const tax = (parseFloat(taxPct) || 0) / 100;
    const tip = (parseFloat(tipPct) || 0) / 100;
    if (mode === "EQUAL") {
      const totalCents = Math.round(parseFloat(total) * 100) || 0;
      if (totalCents <= 0 || people.length === 0) return { shares: [], grandTotal: 0 };
      const withExtras = Math.round(totalCents * (1 + tax + tip));
      return { shares: splitRentEqual(withExtras, people.map((p) => String(p.id))), grandTotal: withExtras };
    }
    const itemCents = people.map((p) => Math.round((parseFloat(p.items) || 0) * 100));
    const subtotal = itemCents.reduce((a, b) => a + b, 0);
    if (subtotal <= 0) return { shares: [], grandTotal: 0 };
    const grandTotal = Math.round(subtotal * (1 + tax + tip));
    // Distribute grand total proportionally to items (largest remainder via weights).
    const exact = itemCents.map((c) => (grandTotal * c) / subtotal);
    const floors = exact.map((v) => Math.floor(v));
    let remainder = grandTotal - floors.reduce((a, b) => a + b, 0);
    const order = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
    const shares = [...floors];
    for (const { i } of order) {
      if (remainder <= 0) break;
      shares[i] += 1;
      remainder -= 1;
    }
    return {
      shares: people.map((p, i) => ({ userId: String(p.id), amountCents: shares[i] })),
      grandTotal,
    };
  }, [mode, total, taxPct, tipPct, people]);

  const update = (id: number, patch: Partial<Person>) =>
    setPeople((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  return (
    <section className="bg-[#181a1b] border border-zinc-900 rounded-[24px] p-6 space-y-5 text-left">
      <div className="grid grid-cols-2 gap-2">
        {(["EQUAL", "ITEMIZED"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
              mode === m ? "bg-[#82d0ad]/10 border-[#82d0ad]/40" : "bg-zinc-900 border-zinc-850 hover:border-zinc-700"
            }`}
          >
            <p className="text-xs font-black text-white">{m === "EQUAL" ? "Split equally" : "By items ordered"}</p>
          </button>
        ))}
      </div>

      {mode === "EQUAL" && (
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2" htmlFor="bill-total-before-tax-tip">Bill total before tax & tip ($)</label>
          <Input id="bill-total-before-tax-tip"
            type="number"
            step="0.01"
            min="0"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            className="h-14 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100 text-lg font-bold"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2" htmlFor="tax">Tax %</label>
          <Input id="tax" type="number" min="0" step="0.1" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} className="h-11 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100" />
        </div>
        <div>
          <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2" htmlFor="tip">Tip %</label>
          <Input id="tip" type="number" min="0" step="0.1" value={tipPct} onChange={(e) => setTipPct(e.target.value)} className="h-11 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100" />
        </div>
      </div>

      <div className="space-y-2">
        {people.map((p) => (
          <div key={p.id} className="flex gap-2 items-center">
            <Input
              value={p.name}
              onChange={(e) => update(p.id, { name: e.target.value })}
              placeholder="Name"
              className="h-11 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100 flex-1"
            />
            {mode === "ITEMIZED" && (
              <Input
                type="number"
                min="0"
                step="0.01"
                value={p.items}
                onChange={(e) => update(p.id, { items: e.target.value })}
                placeholder="Their items $"
                className="h-11 w-32 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100 text-right"
              />
            )}
            {people.length > 2 && (
              <button
                type="button"
                onClick={() => setPeople((prev) => prev.filter((x) => x.id !== p.id))}
                aria-label="Remove person"
                className="h-11 w-11 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setPeople((prev) => [...prev, { id: nextId++, name: `Person ${prev.length + 1}`, items: "" }])}
          className="h-10 px-3 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Add person
        </button>
      </div>

      {results.shares.length > 0 && (
        <div className="border-t border-zinc-850 pt-4 space-y-2">
          <h2 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
            Each person pays — total ${(results.grandTotal / 100).toFixed(2)} with tax & tip
          </h2>
          {results.shares.map((s) => {
            const person = people.find((p) => String(p.id) === s.userId);
            return (
              <div key={s.userId} className="flex justify-between items-center text-sm">
                <span className="text-zinc-300 font-medium">{person?.name || "Person"}</span>
                <span className="font-black text-[#82d0ad]">${(s.amountCents / 100).toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
