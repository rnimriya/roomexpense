"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Check, Paperclip, Camera, ScanLine, Loader2, X, Delete, Home, ShoppingCart, Zap, Wifi, Sparkles, Utensils, Car, Clapperboard, Receipt, LayoutGrid } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createExpenseAction, getSplitTemplatesAction, getApartmentMembersAction } from "@/app/actions";
import { Avatar } from "@/components/ui/avatar";
import { SafeAvatarImage } from "@/components/SafeAvatarImage";
import { currencySymbol } from "@/lib/format";
import { parseReceiptText } from "@/lib/receipt-ocr";
import { actionErrorMessage } from "@/lib/action-error";

const CATEGORY_ICONS: Record<string, typeof Receipt> = {
  General: LayoutGrid,
  Rent: Home,
  Groceries: ShoppingCart,
  Utilities: Zap,
  Internet: Wifi,
  Cleaning: Sparkles,
  Food: Utensils,
  Transport: Car,
  Entertainment: Clapperboard,
  Other: Receipt,
};

const CATEGORIES = ["General", "Rent", "Groceries", "Utilities", "Internet", "Cleaning", "Food", "Transport", "Entertainment", "Other"];

type Member = { userId: string; isAdmin: boolean; user: { id: string; name: string | null; email: string | null; image: string | null } };

export default function AddExpensePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const currentUserId = (session?.user as { id?: string })?.id;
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

  // Client-side OCR (self-hosted Tesseract.js in /public/tesseract —
  // no CDN, CSP-clean). Auto-fills amount + title + date + category
  // from the bill photo — user just verifies and saves.
  const runScan = async (file: File) => {
    setScanning(true);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract",
        langPath: "/tesseract",
        gzip: true,
      });
      let text = "";
      try {
        const { data } = await worker.recognize(file);
        text = data.text || "";
      } finally {
        await worker.terminate();
      }
      const parsed = parseReceiptText(text);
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
      toast.error(actionErrorMessage(err, "Scan failed. Please enter the details manually."));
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
      toast.error(actionErrorMessage(err, "Could not upload receipt photo."));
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
      // Cap at 8 digits ($999,999.99) so the amount can never overflow server-side.
      setAmountString((prev) => (prev === "0" ? val : prev.length >= 8 ? prev : prev + val));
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
      const res = await createExpenseAction({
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
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Expense added successfully!");
      router.push("/dashboard");
      router.refresh();
    } catch (error: any) {
      toast.error(actionErrorMessage(error, "Failed to add expense. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const equalShare = members.length > 0 ? amountCents / members.length : 0;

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
          className="h-10 w-10 rounded-[14px] bg-[#181a1b] border border-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
        <span className="font-extrabold text-white text-base tracking-wide">
          {step === 1 ? "New expense" : `Step ${step} of 3`}
        </span>
        <span className="w-10" />
      </div>

      {step === 1 && (
        <div className="flex flex-col flex-1 pb-safe px-6 justify-between">
          <div className="flex-1 flex flex-col items-center justify-center space-y-5">
            <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px]">ENTER AMOUNT</p>
            <div className="flex items-baseline justify-center relative">
              <span className="text-3xl font-bold mr-1.5 select-none text-zinc-500">{symbol}</span>
              <span className="text-5xl font-black tracking-tight leading-none text-zinc-50">{formattedAmount}</span>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 px-3.5 py-2 rounded-full bg-[#181a1b] border border-zinc-900 cursor-pointer"
            >
              {description.trim() ? `${category} · ${description.trim()}` : category}
            </button>
          </div>

          <div className="pb-8 space-y-5">
            <div className="grid grid-cols-3 gap-1.5 max-w-sm mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeypadClick(num.toString())}
                  className="h-12 bg-[#1e2021] text-xl font-bold text-zinc-100 transition-all active:scale-95 flex items-center justify-center rounded-[14px] cursor-pointer"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleKeypadClick(".")}
                className="h-12 bg-[#1e2021] text-xl font-bold text-zinc-450 flex items-center justify-center active:scale-95 rounded-[14px] cursor-pointer"
              >
                .
              </button>
              <button
                type="button"
                onClick={() => handleKeypadClick("0")}
                className="h-12 bg-[#1e2021] text-xl font-bold text-zinc-100 transition-all active:scale-95 flex items-center justify-center rounded-[14px] cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Backspace"
                onClick={() => handleKeypadClick("BACKSPACE")}
                className="h-12 bg-[#1e2021] text-zinc-400 flex items-center justify-center active:scale-95 rounded-[14px] cursor-pointer"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={amountCents === 0}
              className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-[15px] cursor-pointer active:scale-98 disabled:opacity-50"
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
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="radiogroup" aria-label="Expense category">
                {CATEGORIES.map((c) => {
                  const CatIcon = CATEGORY_ICONS[c] ?? Receipt;
                  const active = category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategory(c)}
                      className={`flex-none inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                        active
                          ? "bg-[#82d0ad] text-zinc-950 border-[#82d0ad]"
                          : "bg-[#181a1b] text-zinc-200 border-zinc-900 hover:border-zinc-700"
                      }`}
                    >
                      <CatIcon className="h-3.5 w-3.5" /> {c}
                    </button>
                  );
                })}
              </div>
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
          <div className="flex-1 mt-6 space-y-5">
            <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px] text-center">HOW TO SPLIT?</p>

            {/* Paid by row */}
            <div className="bg-[#181a1b] border border-zinc-900 rounded-[22px] px-3.5 py-3 flex items-center gap-2.5">
              <Avatar className="h-7 w-7 border border-zinc-800 overflow-hidden relative shrink-0">
                <SafeAvatarImage src={members.find((m) => m.userId === currentUserId)?.user.image} alt="You" />
              </Avatar>
              <span className="text-xs font-semibold text-zinc-300">Paid by <b className="text-zinc-100">You</b></span>
              <span className="ml-auto text-[11px] font-semibold text-zinc-500">
                {expenseDate ? new Date(expenseDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </span>
            </div>

            {/* Split tabs (v0 seg control) */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[16px] bg-[#1e2021]" role="tablist" aria-label="Split type">
              {[
                { id: "EQUAL", label: "Equally" },
                { id: "EXACT", label: "Exact" },
                { id: "PERCENTAGE", label: "Percent" },
              ].map((type) => {
                const active = splitType === type.id && !selectedTemplateId;
                return (
                  <button
                    key={type.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSplitType(type.id as "EQUAL" | "EXACT" | "PERCENTAGE");
                      setSelectedTemplateId("");
                    }}
                    className={`h-9 rounded-[12px] text-xs font-extrabold cursor-pointer transition-colors ${
                      active ? "bg-[#181a1b] text-zinc-50 shadow" : "text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {type.label}
                  </button>
                );
              })}
            </div>

            {/* Per-person rows */}
            {!selectedTemplateId && (
              <div className="bg-[#181a1b] border border-zinc-900 rounded-[22px] p-1.5">
                {members.map((m, idx) => {
                  const isMe = m.userId === currentUserId;
                  return (
                    <div key={m.userId} className={`flex items-center gap-2.5 px-3 py-2.5 ${idx > 0 ? "border-t border-zinc-900" : ""}`}>
                      <Avatar className="h-[30px] w-[30px] border border-zinc-800 overflow-hidden relative shrink-0">
                        <SafeAvatarImage src={m.user.image} alt={m.user.name || "Roommate"} />
                      </Avatar>
                      <span className="flex-1 text-xs font-bold text-zinc-200 truncate">{isMe ? "You" : (m.user.name || m.user.email)}</span>
                      {splitType === "EQUAL" && (
                        <>
                          <span className="text-xs font-extrabold text-zinc-200 px-2.5 py-1.5 rounded-[10px] bg-[#1e2021] min-w-[72px] text-right">
                            {symbol}{(equalShare / 100).toFixed(2)}
                          </span>
                          <span className="h-5 w-5 rounded-[7px] bg-[#82d0ad] text-zinc-950 flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        </>
                      )}
                      {splitType === "EXACT" && (
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={exactInputs[m.userId] || ""}
                          onChange={(e) => setExactInputs((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                          placeholder="0.00"
                          aria-label={`Amount for ${m.user.name || "roommate"}`}
                          className="w-24 h-9 bg-[#1e2021] border-zinc-900 rounded-[10px] text-xs font-bold text-zinc-200 text-right"
                        />
                      )}
                      {splitType === "PERCENTAGE" && (
                        <>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={percentInputs[m.userId] || ""}
                            onChange={(e) => setPercentInputs((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                            placeholder="0"
                            aria-label={`Percent for ${m.user.name || "roommate"}`}
                            className="w-20 h-9 bg-[#1e2021] border-zinc-900 rounded-[10px] text-xs font-bold text-zinc-200 text-right"
                          />
                          <span className="text-xs text-zinc-500 font-bold">%</span>
                        </>
                      )}
                    </div>
                  );
                })}
                {splitType === "EXACT" && (
                  <p className={`text-[10px] font-bold px-3 py-2 ${exactTotal === amountCents ? "text-[#82d0ad]" : "text-orange-400"}`}>
                    Entered: {symbol}{(exactTotal / 100).toFixed(2)} / {symbol}{formattedAmount}
                  </p>
                )}
                {splitType === "PERCENTAGE" && (
                  <p className={`text-[10px] font-bold px-3 py-2 ${Math.abs(percentTotal - 100) < 0.01 ? "text-[#82d0ad]" : "text-orange-400"}`}>
                    Entered: {percentTotal.toFixed(2)}% / 100%
                  </p>
                )}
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
            className="w-full h-12 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] text-sm font-black rounded-[15px] mt-6 shrink-0 cursor-pointer active:scale-98 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save expense"}
          </button>
        </div>
      )}
    </div>
  );
}
