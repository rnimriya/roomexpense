import type { Metadata } from "next";
import Link from "next/link";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export const metadata: Metadata = {
  title: "Terms of Service | Rentify",
  description: "The terms that apply when you use Rentify to split expenses with roommates.",
  alternates: { canonical: `${BASE_URL}/terms` },
};

export default function TermsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Rentify Terms of Service",
    url: `${BASE_URL}/terms`,
    description: "The terms that apply when you use Rentify.",
  };
  return (
    <div className="min-h-full bg-[#0c0e0e] text-zinc-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-[640px] mx-auto px-3 sm:px-6 py-10 space-y-6 text-left">
        <Link href="/login" className="inline-block">
          <img src="/logo.webp" alt="Rentify" className="h-9 w-auto" />
        </Link>
        <h1 className="text-3xl font-black text-white">Terms of Service</h1>
        <p className="text-xs text-zinc-500">Last updated: December 4, 2026</p>

        <div className="space-y-5 text-sm text-zinc-400 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black text-white">What Rentify is</h2>
            <p>
              Rentify is a tool for tracking and splitting shared expenses among roommates. It records who
              paid for what and who owes whom. Rentify is not a bank, payment processor, or money
              transmitter: when you settle up, the money moves through your own payment apps (such as
              Venmo, Cash App, Zelle, or UPI) or in cash, and you record the payment in Rentify.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Your account</h2>
            <p>
              You are responsible for your account and for the accuracy of the expenses you enter. Keep
              your password private. You must be old enough to enter into contracts where you live to use
              Rentify.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Free and Premium plans</h2>
            <p>
              The Free plan includes up to 3 members and unlimited expenses. Premium is a flat price
              per household ($4.98 per month or $39.99 per year), paid by one member, and unlocks
              unlimited members plus extra features such as CSV import and security-deposit tracking.
              Every new household starts with a one-time 7-day free Premium trial; no payment is
              taken for the trial. Premium is paid in advance for
              the selected period through PayPal or Stripe and does not auto-renew; when the period ends,
              the apartment returns to the Free plan and your data stays intact. Prices may change for
              future purchases; changes will be shown before you pay.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Acceptable use</h2>
            <p>
              Do not use Rentify for anything unlawful, to harass others, or to enter data about people
              without a legitimate reason. Apartment admins are responsible for who they invite.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Your data</h2>
            <p>
              You own the data you enter. You can export it at any time and delete your account from
              Profile → Your data. See our{" "}
              <Link href="/privacy" className="text-[#82d0ad] hover:underline">
                Privacy Policy
              </Link>{" "}
              for details.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Availability and liability</h2>
            <p>
              Rentify is provided &quot;as is&quot;. We work to keep balances accurate, but you should
              verify important amounts before paying. To the extent permitted by law, we are not liable
              for disputes between roommates, payments sent to the wrong person through third-party apps,
              or losses from service interruptions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Changes and contact</h2>
            <p>
              We may update these terms; the current version will always be on this page. Questions:
              email{" "}
              <a href="mailto:hello@rentify.app" className="text-[#82d0ad] hover:underline">
                hello@rentify.app
              </a>
              .
            </p>
          </section>
        </div>

        <footer className="text-[11px] text-zinc-600 flex flex-wrap gap-x-4 gap-y-1 pt-2">
          <Link href="/privacy" className="hover:text-zinc-300">Privacy</Link>
          <Link href="/tools/rent-split-calculator" className="hover:text-zinc-300">Rent Split Calculator</Link>
          <Link href="/tools/bill-split-calculator" className="hover:text-zinc-300">Bill Split Calculator</Link>
          <Link href="/splitwise-alternative" className="hover:text-zinc-300">Splitwise Alternative</Link>
          <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
        </footer>
      </div>
    </div>
  );
}
