import type { Metadata } from "next";
import Link from "next/link";
import { RentSplitCalculator } from "./RentSplitCalculator";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export const metadata: Metadata = {
  title: "Rent Split Calculator — Split Rent by Room Size, Income, or Equal | Rentify",
  description:
    "Free rent split calculator for roommates. Split rent equally, by room size (sq ft), by income, or prorated for a mid-month move-in or move-out. No sign-up needed.",
  alternates: { canonical: `${BASE_URL}/tools/rent-split-calculator` },
  openGraph: {
    title: "Rent Split Calculator | Rentify",
    description: "Split rent fairly by room size, income, equal shares, or prorated days. Free, no sign-up.",
    type: "website",
  },
};

const FAQS = [
  {
    q: "How do you split rent by room size?",
    a: "Add up the square footage of each bedroom, then divide the total rent in the same proportions. A 150 sq ft room in a 400 sq ft total pays 37.5% of the rent. This calculator does that math for you and rounds so the shares add up exactly to the rent.",
  },
  {
    q: "How do you split rent by income?",
    a: "Each roommate pays the same percentage of their own income toward rent. If one person earns $4,000 a month and another earns $2,000, the higher earner pays twice as much rent, so the burden feels equal.",
  },
  {
    q: "How is rent prorated for a mid-month move-in?",
    a: "Divide the monthly rent by the number of days in the month, then multiply by the days actually lived there. For example, moving in on the 11th of a 30-day month means paying 20/30 of a full month's share.",
  },
  {
    q: "Is an equal rent split always fair?",
    a: "Equal is simplest when rooms and incomes are similar. If one room is much bigger, has an en-suite bathroom, or incomes differ a lot, splitting by room size or income usually feels fairer.",
  },
];

export default function RentSplitCalculatorPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Rent Split Calculator",
        url: `${BASE_URL}/tools/rent-split-calculator`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        description:
          "Split rent equally, by room size, by income, or prorated for a mid-month move-in or move-out.",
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
          <h1 className="text-3xl font-black text-white leading-tight">Rent Split Calculator</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Splitting rent with roommates? Enter your total rent and pick a method — equal shares, by
            room size, by income, or prorated for someone moving in or out mid-month. Free, no sign-up.
          </p>
        </header>

        <RentSplitCalculator />

        <section className="space-y-4 text-left">
          <h2 className="text-lg font-black text-white">Which split method should you use?</h2>
          <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
            <p>
              <b className="text-zinc-200">Equal</b> works when rooms are similar.{" "}
              <b className="text-zinc-200">By room size</b> is fairer when one bedroom is clearly bigger or
              has its own bathroom. <b className="text-zinc-200">By income</b> keeps the rent burden equal
              when roommates earn very different amounts. <b className="text-zinc-200">Prorated</b> covers
              the month someone moves in or out partway through.
            </p>
            <p>
              Once you agree on the split, tracking it every month is the hard part.{" "}
              <Link href="/register" className="text-[#82d0ad] hover:underline font-bold">
                Rentify
              </Link>{" "}
              splits rent, groceries and utilities automatically, shows who owes whom, and lets you settle
              up in one tap — free for unlimited roommates.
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
          <Link href="/tools/bill-split-calculator" className="hover:text-zinc-300">Bill Split Calculator</Link>
          <Link href="/splitwise-alternative" className="hover:text-zinc-300">Splitwise Alternative</Link>
          <Link href="/privacy" className="hover:text-zinc-300">Privacy</Link>
          <Link href="/terms" className="hover:text-zinc-300">Terms</Link>
          <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
        </footer>
      </div>
    </main>
  );
}
