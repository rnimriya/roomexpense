"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { splitRentEqual, splitRentBySqft, splitRentByIncome, splitRentProrated } from "@/lib/rent-split";

type Mode = "EQUAL" | "SQFT" | "INCOME" | "PRORATED";
type Person = { id: number; name: string; value: string };

const MODES: { id: Mode; label: string; field: string; placeholder: string }[] = [
  { id: "EQUAL", label: "Equal", field: "", placeholder: "" },
  { id: "SQFT", label: "By room size", field: "Room size (sq ft)", placeholder: "150" },
  { id: "INCOME", label: "By income", field: "Monthly income ($)", placeholder: "3000" },
  { id: "PRORATED", label: "Prorated", field: "Days lived this month", placeholder: "30" },
];

let nextId = 4;

export function RentSplitCalculator() {
  const [rent, setRent] = useState("2400");
  const [mode, setMode] = useState<Mode>("EQUAL");
  const [people, setPeople] = useState<Person[]>([
    { id: 1, name: "Roommate 1", value: "" },
    { id: 2, name: "Roommate 2", value: "" },
    { id: 3, name: "Roommate 3", value: "" },
  ]);

  const rentCents = Math.round(parseFloat(rent) * 100) || 0;
  const active = MODES.find((m) => m.id === mode) as (typeof MODES)[number];

  const shares = useMemo(() => {
    if (rentCents <= 0 || people.length === 0) return [];
    const ids = people.map((p) => String(p.id));
    if (mode === "EQUAL") return splitRentEqual(rentCents, ids);
    if (mode === "SQFT")
      return splitRentBySqft(rentCents, people.map((p) => ({ userId: String(p.id), sqft: parseFloat(p.value) || 0 })));
    if (mode === "INCOME")
      return splitRentByIncome(rentCents, people.map((p) => ({ userId: String(p.id), income: parseFloat(p.value) || 0 })));
    return splitRentProrated(rentCents, people.map((p) => ({ userId: String(p.id), daysPresent: parseInt(p.value || "30", 10) || 0 })));
  }, [rentCents, mode, people]);

  const update = (id: number, patch: Partial<Person>) =>
    setPeople((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  return (
    <section className="bg-[#181a1b] border border-zinc-900 rounded-[24px] p-6 space-y-5 text-left">
      <div>
        <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2" htmlFor="total-monthly-rent">Total monthly rent ($)</label>
        <Input id="total-monthly-rent"
          type="number"
          step="0.01"
          min="0"
          value={rent}
          onChange={(e) => setRent(e.target.value)}
          className="h-14 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100 text-lg font-bold"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
              mode === m.id ? "bg-[#82d0ad]/10 border-[#82d0ad]/40" : "bg-zinc-900 border-zinc-850 hover:border-zinc-700"
            }`}
          >
            <p className="text-xs font-black text-white">{m.label}</p>
          </button>
        ))}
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
            {mode !== "EQUAL" && (
              <Input
                type="number"
                min="0"
                value={p.value}
                onChange={(e) => update(p.id, { value: e.target.value })}
                placeholder={active.placeholder}
                aria-label={active.field}
                className="h-11 w-32 bg-zinc-900 border-zinc-850 rounded-xl text-zinc-100 text-right"
              />
            )}
            {people.length > 2 && (
              <button
                type="button"
                onClick={() => setPeople((prev) => prev.filter((x) => x.id !== p.id))}
                aria-label="Remove roommate"
                className="h-11 w-11 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setPeople((prev) => [...prev, { id: nextId++, name: `Roommate ${prev.length + 1}`, value: "" }])}
          className="h-10 px-3 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-300 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Add roommate
        </button>
      </div>

      {shares.length > 0 && (
        <div className="border-t border-zinc-850 pt-4 space-y-2">
          <h2 className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Each person pays</h2>
          {shares.map((s) => {
            const person = people.find((p) => String(p.id) === s.userId);
            return (
              <div key={s.userId} className="flex justify-between items-center text-sm">
                <span className="text-zinc-300 font-medium">{person?.name || "Roommate"}</span>
                <span className="font-black text-[#82d0ad]">${(s.amountCents / 100).toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
