"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, Paperclip, User, Camera, ScanLine, Loader2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createExpenseAction, getSplitTemplatesAction, getApartmentMembersAction } from "@/app/actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { currencySymbol } from "@/lib/format";
import { CustomSelect } from "@/components/CustomSelect";
import { parseReceiptText } from "@/lib/receipt-ocr";

const CATEGORIES = ["General", "Rent", "Groceries", "Utilities", "Internet", "Cleaning", "Food", "Transport", "Entertainment", "Other"];

type Member = { userId: string; isAdmin: boolean; user: { id: string; name: string | null; email: string | null; image: string | null } };

export default function AddExpensePage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [amountString, setAmountString] = useState("0");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [splitType, setSplitType] = useState<"EQUAL" | "EXACT" | "PERCENTAGE">("EQUAL");
  const [loading, setLoading] = useState(false);

  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [receiptUrl, setReceiptUrl] = useState<string>("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [storageNote, setStorageNote] = useState<string>("");
  const [expenseDate, setExpenseDate] = useState<string>(""); // yyyy-mm-dd

  // Client-side OCR (Tesseract.js from CDN, loaded on demand). Auto-fills
  // amount + title + date + category from the bill photo — user just
  // verifies and saves. Never fakes a result.
  const runScan = async (file: File) => {
    setScanning(true);
    try {
      const w = window as unknown as { Tesseract?: { recognize: (img: File, lang: string) => Promise<{ data: { text: string } }> } };
      if (!w.Tesseract) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Could not load the scanner."));
          document.head.appendChild(script);
        });
      }
      if (!w.Tesseract) throw new Error("Scanner unavailable.");
      const { data } = await w.Tesseract.recognize(file, "eng");
      const parsed = parseReceiptText(data.text || "");
      const filled: string[] = [];
      if (parsed.amountCents && parsed.amountCents > 0) {
        setAmountString(String(parsed.amountCents));
        filled.push(`amount ${(parsed.amountCents / 100).toFixed(2)}`);
      }
      if (parsed.title) {
        setDescription((prev) => (prev.trim() === "" ? parsed.title! : prev));
        filled.push(`title "${parsed.title}"`);
      }
      if (parsed.dateISO) {
        setExpenseDate(parsed.dateISO);
        filled.push(`date ${parsed.dateISO}`);
      }
      if (parsed.category && CATEGORIES.includes(parsed.category)) {
        setCategory((prev) => (prev === "General" ? parsed.category! : prev));
        filled.push(`category ${parsed.category}`);
      }
      if (filled.length) {
        toast.success(`Bill scanned — filled ${filled.join(", ")}. Please verify before saving.`);
      } else {
        toast.error("Could not read details from that photo. Please enter them manually.");
      }
    } catch (err: any) {
      toast.error(err.message || "Scan failed. Please enter the details manually.");
    } finally {
      setScanning(false);
    }
  };

  const handleReceiptFile = async (file: File) => {
    setReceiptFile(file);
    setUploading(true);
    setStorageNote("");
    // Scan immediately so the entry fills itself — upload runs in parallel.
    void runScan(file);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/receipts/upload", { method: "POST", body: form });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.status === 501) {
        setStorageNote("Receipt photo storage is not configured yet — the photo stays on this device only. Paste a link below to attach one.");
        return;
      }
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed.");
      setReceiptUrl(data.url);
      toast.success("Receipt photo attached.");
    } catch (err: any) {
      toast.error(err.message || "Could not upload receipt photo.");
    } finally {
      setUploading(false);
    }
  };

  const handleScan = () => {
    if (!receiptFile) {
      toast.error("Choose a receipt photo first.");
      return;
    }
    void runScan(receiptFile);
  };

  const [members, setMembers] = useState<Member[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [percentInputs, setPercentInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      try {
        const [tpl, data] = await Promise.all([getSplitTemplatesAction(), getApartmentMembersAction()]);
        setTemplates(tpl);
        setMembers(data.members);
        setCurrency(data.currency);
      } catch (err) {
        console.error("Failed to load expense form data", err);
      }
    }
    load();
  }, []);

  const handleKeypadClick = (val: string) => {
    if (val === "BACKSPACE") {
      setAmountString((prev) => (prev.length > 1 ? prev.slice(0, -1) : "0"));
    } else if (val === ".") {
      return;
    } else {
      setAmountString((prev) => (prev === "0" ? val : prev + val));
    }
  };

  const amountCents = parseInt(amountString, 10) || 0;
  const formattedAmount = (amountCents / 100).toFixed(2);
  const symbol = currencySymbol(currency);

  const exactTotal = members.reduce((sum, m) => sum + Math.round(parseFloat(exactInputs[m.userId] || "0") * 100), 0);
  const percentTotal = members.reduce((sum, m) => sum + parseFloat(percentInputs[m.userId] || "0"), 0);

  const handleSubmit = async () => {
    setLoading(true);
    let customSplits: { userId: string; amount?: number; percent?: number }[] | undefined;
    let activeSplitType = splitType;

    if (selectedTemplateId) {
      const template = templates.find((t) => t.id === selectedTemplateId);
      if (template) {
        customSplits = JSON.parse(template.splits);
        activeSplitType = "PERCENTAGE";
      }
    } else if (splitType === "EXACT") {
      customSplits = members.map((m) => ({
        userId: m.userId,
        amount: Math.round(parseFloat(exactInputs[m.userId] || "0") * 100),
      }));
      if (customSplits.reduce((s, x) => s + (x.amount ?? 0), 0) !== amountCents) {
        toast.error(`Exact amounts must add up to ${symbol}${formattedAmount}.`);
        setLoading(false);
        return;
      }
    } else if (splitType === "PERCENTAGE") {
      customSplits = members.map((m) => ({
        userId: m.userId,
        percent: parseFloat(percentInputs[m.userId] || "0"),
      }));
      if (Math.abs(customSplits.reduce((s, x) => s + (x.percent ?? 0), 0) - 100) > 0.01) {
        toast.error("Percentages must add up to 100%.");
        setLoading(false);
        return;
      }
    }

    try {
      await createExpenseAction({
        description,
        totalAmount: amountCents,
        splitType: activeSplitType,
        category,
        receiptUrl: receiptUrl.trim() || undefined,
        expenseDate: expenseDate || undefined,
        isRecurring,
        recurringInterval: isRecurring ? "MONTHLY" : undefined,
        customSplits,
      });
      toast.success("Expense added successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to add expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0c0e0e] text-zinc-550 relative overflow-hidden select-none">
      <div className="flex items-center justify-between p-6 bg-[#0c0e0e] z-40 shrink-0">
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3);
            else router.push("/dashboard");
          }}
          className="p-2 -m-1 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors cursor-pointer"
        >
          <X className="h-6 w-6" />
        </button>
        <span className="font-extrabold text-white text-base tracking-wide">
          {step === 1 ? "Add Expense" : `Step ${step} of 3`}
        </span>
        <Avatar className="h-8 w-8 border border-[#82d0ad]/20">
          <AvatarFallback className="bg-zinc-900 text-[#82d0ad] font-bold text-xs"><User className="h-4 w-4" /></AvatarFallback>
        </Avatar>
      </div>

      {step === 1 && (
        <div className="flex flex-col flex-1 pb-safe px-6 justify-between">
          <div className="flex-1 flex flex-col items-center justify-center space-y-6">
            <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px]">ENTER AMOUNT</p>
            <div className="flex items-baseline justify-center text-[#82d0ad] relative">
              <span className="text-3xl font-normal mr-1.5 select-none opacity-80">{symbol}</span>
              <span className="text-5xl font-black tracking-tight leading-none">{formattedAmount}</span>
            </div>
          </div>

          <div className="pb-8 space-y-6">
            <div className="grid grid-cols-3 gap-y-4 gap-x-8 max-w-xs mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeypadClick(num.toString())}
                  className="h-14 hover:bg-zinc-900/40 text-2xl font-extrabold text-zinc-100 transition-colors active:scale-90 flex items-center justify-center rounded-full cursor-pointer"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleKeypadClick(".")}
                className="h-14 text-2xl font-extrabold text-zinc-450 flex items-center justify-center active:scale-90 rounded-full cursor-pointer"
              >
                .
              </button>
              <button
                type="button"
                onClick={() => handleKeypadClick("0")}
                className="h-14 hover:bg-zinc-900/40 text-2xl font-extrabold text-zinc-100 transition-colors active:scale-90 flex items-center justify-center rounded-full cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => handleKeypadClick("BACKSPACE")}
                className="h-14 text-[11px] font-black text-zinc-400 uppercase tracking-widest flex items-center justify-center active:scale-90 rounded-full cursor-pointer"
              >
                backspace
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={amountCents === 0}
              className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-xl cursor-pointer active:scale-98 disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col flex-1 px-6 pb-8 justify-between text-left">
          <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm mx-auto space-y-6">
            <div className="text-center w-full">
              <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px] mb-4">WHAT IS THIS FOR?</p>
              <Input
                autoFocus
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Internet Bill"
                className="h-14 bg-[#1e2021] border-zinc-900 text-lg text-center placeholder:text-zinc-700 font-bold rounded-xl focus-visible:ring-zinc-800 text-zinc-200"
              />
            </div>

            <div className="w-full">
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Category</label>
              <CustomSelect
                value={category}
                onChange={setCategory}
                ariaLabel="Expense category"
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>

            <div className="w-full">
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block mb-2">Bill date (optional)</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full h-12 bg-[#1e2021] border border-zinc-900 rounded-xl text-sm text-zinc-200 px-3 outline-none focus:border-[#82d0ad]/50 [color-scheme:dark]"
              />
            </div>

            <div className="w-full space-y-2">
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block">
                Receipt photo (optional) — auto-fills the entry
              </label>
              <div className="flex gap-2">
                <label className="flex-1 h-12 bg-[#1e2021] border border-zinc-900 rounded-xl text-sm text-zinc-300 flex items-center justify-center gap-2 cursor-pointer hover:border-zinc-700">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin text-[#82d0ad]" /> : <Camera className="h-4 w-4 text-[#82d0ad]" />}
                  {uploading ? "Uploading…" : receiptFile ? receiptFile.name.slice(0, 24) : "Add receipt photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleReceiptFile(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleScan}
                  disabled={scanning || !receiptFile}
                  className="h-12 px-4 bg-zinc-900 border border-zinc-850 hover:border-[#82d0ad]/50 text-zinc-200 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4 text-[#82d0ad]" />}
                  {scanning ? "Scanning…" : "Scan bill"}
                </button>
              </div>
              {storageNote && <p className="text-[9px] text-orange-400">{storageNote}</p>}
              <div className="relative flex items-center">
                <Paperclip className="absolute left-4 h-4 w-4 text-zinc-500" />
                <Input
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  placeholder="…or paste a link to the receipt image"
                  className="h-12 bg-[#1e2021] border-zinc-900 rounded-xl text-sm pl-11 text-zinc-200"
                />
              </div>
              <p className="text-[9px] text-zinc-550">
                Scanning reads the amount, shop name and date from the photo on your device — always verify before saving.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-[#181a1b] p-4.5 rounded-xl border border-zinc-900 w-full">
              <input
                type="checkbox"
                id="isRecurring"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-5 w-5 rounded border-zinc-800 bg-zinc-900 text-[#82d0ad] focus:ring-[#82d0ad]/20"
              />
              <label htmlFor="isRecurring" className="text-xs font-bold text-zinc-300 cursor-pointer">
                Repeat this expense monthly (Rent/Internet)
              </label>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(3)}
            disabled={description.trim() === ""}
            className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-xl mt-auto cursor-pointer active:scale-98 disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col flex-1 px-6 pb-8 overflow-y-auto text-left justify-between">
          <div className="flex-1 mt-6 space-y-6">
            <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px] text-center">HOW TO SPLIT?</p>

            <div className="space-y-3">
              {[
                { id: "EQUAL", label: "Equally", desc: "Split the cost evenly among everyone." },
                { id: "EXACT", label: "Exact Amounts", desc: "Specify exactly who owes what." },
                { id: "PERCENTAGE", label: "Percentages", desc: "Split by percentage." },
              ].map((type) => (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => {
                    setSplitType(type.id as "EQUAL" | "EXACT" | "PERCENTAGE");
                    setSelectedTemplateId("");
                  }}
                  className={`w-full p-4 rounded-xl border cursor-pointer transition-all text-left ${
                    splitType === type.id && !selectedTemplateId
                      ? "border-[#82d0ad] bg-[#82d0ad]/5"
                      : "border-zinc-900 bg-[#181a1b] hover:border-zinc-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className={`font-bold text-sm ${splitType === type.id && !selectedTemplateId ? "text-[#82d0ad]" : "text-zinc-100"}`}>
                        {type.label}
                      </h3>
                      <p className="text-[10px] text-zinc-550 mt-0.5">{type.desc}</p>
                    </div>
                    {splitType === type.id && !selectedTemplateId && <Check className="h-4 w-4 text-[#82d0ad]" />}
                  </div>
                </button>
              ))}
            </div>

            {splitType === "EXACT" && !selectedTemplateId && (
              <div className="bg-[#181a1b] border border-zinc-900 rounded-xl p-4 space-y-3">
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                  Amount each person owes (total {symbol}{formattedAmount})
                </p>
                {members.map((m) => (
                  <div key={m.userId} className="flex items-center gap-3">
                    <span className="flex-1 text-xs font-semibold text-zinc-300">{m.user.name || m.user.email}</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={exactInputs[m.userId] || ""}
                      onChange={(e) => setExactInputs((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                      placeholder="0.00"
                      className="w-28 h-10 bg-[#1e2021] border-zinc-900 rounded-lg text-sm text-zinc-200"
                    />
                  </div>
                ))}
                <p className={`text-[10px] font-bold ${exactTotal === amountCents ? "text-[#82d0ad]" : "text-orange-400"}`}>
                  Entered: {symbol}{(exactTotal / 100).toFixed(2)} / {symbol}{formattedAmount}
                </p>
              </div>
            )}

            {splitType === "PERCENTAGE" && !selectedTemplateId && (
              <div className="bg-[#181a1b] border border-zinc-900 rounded-xl p-4 space-y-3">
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Percentage each person owes</p>
                {members.map((m) => (
                  <div key={m.userId} className="flex items-center gap-3">
                    <span className="flex-1 text-xs font-semibold text-zinc-300">{m.user.name || m.user.email}</span>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={percentInputs[m.userId] || ""}
                      onChange={(e) => setPercentInputs((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                      placeholder="0"
                      className="w-28 h-10 bg-[#1e2021] border-zinc-900 rounded-lg text-sm text-zinc-200"
                    />
                    <span className="text-xs text-zinc-500">%</span>
                  </div>
                ))}
                <p className={`text-[10px] font-bold ${Math.abs(percentTotal - 100) < 0.01 ? "text-[#82d0ad]" : "text-orange-400"}`}>
                  Entered: {percentTotal.toFixed(2)}% / 100%
                </p>
              </div>
            )}

            {templates.length > 0 && (
              <div className="pt-2">
                <p className="text-zinc-500 font-bold uppercase tracking-wider text-[11px] mb-3">Saved Split Templates</p>
                <div className="space-y-3">
                  {templates.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => {
                        setSelectedTemplateId(template.id);
                        setSplitType("PERCENTAGE");
                      }}
                      className={`w-full p-4 rounded-xl border cursor-pointer transition-all text-left ${
                        selectedTemplateId === template.id
                          ? "border-[#82d0ad] bg-[#82d0ad]/5"
                          : "border-zinc-900 bg-[#181a1b] hover:border-zinc-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className={`font-bold text-sm ${selectedTemplateId === template.id ? "text-[#82d0ad]" : "text-zinc-100"}`}>
                            {template.name}
                          </h3>
                          <p className="text-[10px] text-zinc-500 mt-0.5">Saved percentage ratio for rent splitting.</p>
                        </div>
                        {selectedTemplateId === template.id && <Check className="h-4 w-4 text-[#82d0ad]" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="w-full h-13 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-xl mt-6 shrink-0 cursor-pointer active:scale-98 disabled:opacity-50"
          >
            {loading ? "Adding..." : "Add Expense"}
          </button>
        </div>
      )}
    </div>
  );
}
