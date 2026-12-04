import type { Metadata } from "next";
import Link from "next/link";
import { BillSplitCalculator } from "./BillSplitCalculator";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export const metadata: Metadata = {
  title: "Bill Split Calculator — Split Any Bill with Roommates or Friends | Rentify",
  description:
    "Free bill split calculator: enter a total, add people, split equally or by custom amounts, and add tax and tip. Perfect for groceries, utilities, and group dinners. No sign-up needed.",
  alternates: { canonical: `${BASE_URL}/tools/bill-split-calculator` },
  openGraph: {
    title: "Bill Split Calculator | Rentify",
    description: "Split any bill equally or by custom amounts, with tax and tip. Free, no sign-up.",
    type: "website",
  },
};

const FAQS = [
  {
    q: "How do you split a bill equally?",
    a: "Divide the total (including tax and tip) by the number of people. This calculator rounds to whole cents and distributes any leftover cent so the shares always add up exactly to the bill.",
  },
  {
    q: "How do you split a bill when people ordered different amounts?",
    a: "Enter what each person ordered, then split the shared tax and tip in the same proportions. The calculator's custom mode does this: type each person's items total, add tax and tip percentages, and it works out each final share.",
  },
  {
    q: "Should you tip on the pre-tax or post-tax amount?",
    a: "In the US, tipping on the pre-tax subtotal is standard. This calculator applies tip to the items subtotal and adds tax separately, which matches how most restaurants print the bill.",
  },
  {
    q: "How do roommates keep track of shared bills over time?",
    a: "A one-off calculator settles one bill. For ongoing shared costs like groceries and utilities, an app like Rentify keeps a running balance so nobody has to remember who paid last.",
  },
];

export default function BillSplitCalculatorPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Bill Split Calculator",
        url: `${BASE_URL}/tools/bill-split-calculator`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description: "Split a bill equally or by custom amounts, with tax and tip.",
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
    <main className="min-h-full bg-[#0c0e0e] text-zinc-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-[640px] mx-auto px-3 sm:px-6 py-10 space-y-8">
        <header className="space-y-3 text-left">
          <Link href="/login" className="inline-block">
            <img src="/logo.webp" alt="Rentify" className="h-9 w-auto" />
          </Link>
          <h1 className="text-3xl font-black text-white leading-tight">Bill Split Calculator</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Split any bill with roommates or friends — equally, or by what each person actually ordered,
            with tax and tip handled. Free, no sign-up.
          </p>
        </header>

        <BillSplitCalculator />

        <section className="space-y-4 text-left">
          <h2 className="text-lg font-black text-white">Equal vs. itemized splits</h2>
          <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
            <p>
              <b className="text-zinc-200">Equal splits</b> are fastest for shared groceries and utilities
              where everyone benefits the same. <b className="text-zinc-200">Itemized splits</b> are fairer
              at restaurants, where one person&apos;s steak shouldn&apos;t be paid for by the person who had
              a salad.
            </p>
            <p>
              Splitting the same household bills every month?{" "}
              <Link href="/register" className="text-[#82d0ad] hover:underline font-bold">
                Rentify
              </Link>{" "}
              keeps a running balance for your apartment, sends settle-up reminders, and is free for
              unlimited roommates.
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
          <Link href="/splitwise-alternative" className="hover:text-zinc-300">Splitwise Alternative</Link>
          <Link href="/privacy" className="hover:text-zinc-300">Privacy</Link>
          <Link href="/terms" className="hover:text-zinc-300">Terms</Link>
          <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
        </footer>
      </div>
    </main>
  );
}
