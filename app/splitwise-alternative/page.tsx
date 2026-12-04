import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export const metadata: Metadata = {
  title: "Splitwise Alternative with Unlimited Free Expenses | Rentify",
  description:
    "Looking for a Splitwise alternative? Rentify gives roommates unlimited free expenses for up to 3 members, flat household pricing, rent splitting by room size or income, and CSV import from Splitwise.",
  alternates: { canonical: `${BASE_URL}/splitwise-alternative` },
  openGraph: {
    title: "Splitwise Alternative — Unlimited Free Expenses | Rentify",
    description:
      "Unlimited free expenses for up to 3 members, flat $4.98/month per household Premium ($39.99/year, 7-day free trial for new households), rent workflow, and Splitwise CSV import.",
    type: "website",
  },
};

const FAQS = [
  {
    q: "Why are people looking for a Splitwise alternative?",
    a: "In December 2023 Splitwise limited its free plan to roughly 3–5 expenses per day (with a short wait between entries). Households that log groceries, utilities, and rent every day hit that cap quickly, which is why many roommates started looking for alternatives without a daily limit.",
  },
  {
    q: "Is Rentify really free to use?",
    a: "Yes. The Free plan includes up to 3 members and unlimited expenses — core splitting is free forever. Premium is an optional flat price per household ($4.98/month or $39.99/year, one person pays) that adds unlimited members, CSV import and security-deposit tracking. New households get a 7-day free Premium trial.",
  },
  {
    q: "Can I import my Splitwise history into Rentify?",
    a: "Yes. Export your expenses from Splitwise as a CSV and import them with Rentify's CSV import (a Premium feature). Rows that cannot be matched to a roommate are reported back to you instead of being silently dropped.",
  },
  {
    q: "How is Rentify different from Splitwise?",
    a: "Rentify is built specifically for roommates sharing a home: rent splitting by room size or income, prorated splits for mid-month move-ins, security-deposit tracking, a shared grocery list, and one-tap settle links for Venmo, Cash App, Zelle, and UPI. Splitwise is a general-purpose expense splitter for groups of all kinds.",
  },
  {
    q: "Do my roommates need to pay too?",
    a: "No. On the Free plan nobody pays. On Premium, one person pays the flat household price and every roommate in the apartment is covered — there is no per-person charge.",
  },
];

const ROWS: { label: string; rentify: string; splitwise: string }[] = [
  { label: "Free expenses", rentify: "Unlimited", splitwise: "Capped at ~3–5 per day (since Dec 2023)" },
  { label: "Free roommates / members", rentify: "Up to 3", splitwise: "Unlimited" },
  { label: "Paid pricing", rentify: "$4.98/mo or $39.99/yr per household (one payer; 7-day free trial)", splitwise: "Paid plans available" },
  { label: "Rent split by room size or income", rentify: "Built in", splitwise: "Manual percentages" },
  { label: "Prorated move-in / move-out splits", rentify: "Built in", splitwise: "Manual calculation" },
  { label: "Security-deposit tracking", rentify: "Built in (Premium)", splitwise: "Not a dedicated feature" },
  { label: "Shared grocery list", rentify: "Built in", splitwise: "Not a dedicated feature" },
  { label: "Settle with Venmo / Cash App / Zelle / UPI links", rentify: "One-tap prefilled links", splitwise: "Payment integrations vary by region" },
  { label: "Import from the other app", rentify: "CSV import from Splitwise (Premium)", splitwise: "—" },
];

export default function SplitwiseAlternativePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: "Splitwise Alternative with Unlimited Free Expenses — Rentify",
        url: `${BASE_URL}/splitwise-alternative`,
        description:
          "Rentify is a roommate expense-splitting app with unlimited free expenses for up to 3 members, flat household pricing, and CSV import from Splitwise.",
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="min-h-full bg-[#0c0e0e] text-zinc-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-[640px] mx-auto px-3 sm:px-6 py-10 space-y-8">
        <header className="space-y-3 text-left">
          <Link href="/login" className="inline-block">
            <img src="/logo.webp" alt="Rentify" className="h-9 w-auto" />
          </Link>
          <h1 className="text-3xl font-black text-white leading-tight">
            A Splitwise alternative with unlimited free expenses
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Since December 2023, Splitwise&apos;s free plan has capped expenses at roughly 3–5 per day —
            painful for households logging groceries, utilities, and rent daily. Rentify was built for
            roommates: <b className="text-zinc-200">unlimited free expenses for up to 3 members</b>, a real rent
            workflow, and flat household pricing if you ever want the extras.
          </p>
          <div className="flex gap-2 pt-1">
            <Link
              href="/register"
              className="h-12 px-6 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] font-black rounded-xl text-sm flex items-center"
            >
              Start free
            </Link>
            <Link
              href="/tools/rent-split-calculator"
              className="h-12 px-6 bg-zinc-900 border border-zinc-850 hover:border-zinc-700 text-zinc-200 font-bold rounded-xl text-sm flex items-center"
            >
              Try the rent calculator
            </Link>
          </div>
        </header>

        <section className="space-y-3 text-left">
          <h2 className="text-lg font-black text-white">Rentify vs. Splitwise</h2>
          <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] overflow-hidden">
            <div className="grid grid-cols-3 text-[10px] font-black uppercase tracking-wider text-zinc-500 border-b border-zinc-900">
              <span className="p-3">Feature</span>
              <span className="p-3 text-[#82d0ad]">Rentify</span>
              <span className="p-3">Splitwise</span>
            </div>
            {ROWS.map((r) => (
              <div key={r.label} className="grid grid-cols-3 text-xs border-b border-zinc-900/60 last:border-0">
                <span className="p-3 font-bold text-zinc-300">{r.label}</span>
                <span className="p-3 text-zinc-200 flex gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#82d0ad] shrink-0 mt-0.5" />
                  {r.rentify}
                </span>
                <span className="p-3 text-zinc-500 flex gap-1.5">
                  <Minus className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  {r.splitwise}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-zinc-600 leading-relaxed">
            Splitwise is a trademark of its respective owner. This page is not affiliated with or endorsed
            by Splitwise. Comparison based on publicly reported free-plan limits as of December 2026;
            features and limits may change.
          </p>
        </section>

        <section className="space-y-3 text-left">
          <h2 className="text-lg font-black text-white">Switching takes minutes</h2>
          <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
            <p>
              <b className="text-zinc-200">1.</b> Export your expenses from Splitwise as a CSV.{" "}
              <b className="text-zinc-200">2.</b> Create your Rentify apartment and add your roommates.{" "}
              <b className="text-zinc-200">3.</b> Import the CSV — Rentify previews every row and reports
              anything it cannot match, so nothing disappears silently.{" "}
              <b className="text-zinc-200">4.</b> Split rent by room size or income, track deposits, and
              settle up with one-tap Venmo, Cash App, Zelle, or UPI links.
            </p>
          </div>
        </section>

        <section className="space-y-3 text-left">
          <h2 className="text-lg font-black text-white">Frequently asked questions</h2>
          {FAQS.map((f) => (
            <div key={f.q} className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-5 space-y-2">
              <h3 className="font-extrabold text-zinc-150 text-sm">{f.q}</h3>
              <p className="text-xs text-zinc-450 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </section>

        <footer className="text-[11px] text-zinc-600 flex flex-wrap gap-x-4 gap-y-1 pt-2">
          <Link href="/tools/rent-split-calculator" className="hover:text-zinc-300">Rent Split Calculator</Link>
          <Link href="/tools/bill-split-calculator" className="hover:text-zinc-300">Bill Split Calculator</Link>
          <Link href="/privacy" className="hover:text-zinc-300">Privacy</Link>
          <Link href="/terms" className="hover:text-zinc-300">Terms</Link>
          <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
        </footer>
      </div>
    </div>
  );
}
