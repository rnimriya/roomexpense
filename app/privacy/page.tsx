import type { Metadata } from "next";
import Link from "next/link";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export const metadata: Metadata = {
  title: "Privacy Policy | Rentify",
  description: "How Rentify collects, uses, and protects your data. Plain English, no fine-print tricks.",
  alternates: { canonical: `${BASE_URL}/privacy` },
};

export default function PrivacyPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Rentify Privacy Policy",
    url: `${BASE_URL}/privacy`,
    description: "How Rentify collects, uses, and protects your data.",
  };
  return (
    <main className="min-h-full bg-[#0c0e0e] text-zinc-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-[640px] mx-auto px-3 sm:px-6 py-10 space-y-6 text-left">
        <Link href="/login" className="inline-block">
          <img src="/logo.webp" alt="Rentify" className="h-9 w-auto" />
        </Link>
        <h1 className="text-3xl font-black text-white">Privacy Policy</h1>
        <p className="text-xs text-zinc-500">Last updated: December 4, 2026</p>

        <div className="space-y-5 text-sm text-zinc-400 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-black text-white">What we collect</h2>
            <p>
              When you create an account we store your name, email address, and a securely hashed password
              (we never store or see your actual password). If you add them, we also store your phone
              number, profile photo link, and the payment-app handles you choose to save (Venmo, Cash App,
              Zelle, UPI) so roommates can pay you.
            </p>
            <p>
              To run the app we store the data you enter: apartments, roommates, expenses, splits,
              settlements, comments, grocery lists, security-deposit records, and notifications. If you
              attach a receipt photo, the photo is stored so your apartment can view it.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">How we use it</h2>
            <p>
              Your data is used only to operate Rentify for you and your apartment: calculating balances,
              showing your shared history to your roommates, sending notifications and reminders you
              trigger, and processing Premium payments through PayPal or Stripe. We do not sell your
              personal data, and we do not use it for advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Who can see your data</h2>
            <p>
              Expenses, balances, grocery items, and deposits are visible only to members of the same
              apartment. Your payment handles are visible to your apartment members so they can settle up
              with you. Service providers that process data on our behalf include our hosting and database
              providers, PayPal and Stripe for payments (they receive only what a payment requires), and
              our email provider for account and reminder emails.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Cookies and local storage</h2>
            <p>
              We use a session cookie to keep you signed in and a cookie to remember which apartment you
              last opened. The app may cache static files on your device so it loads faster and works
              offline. We do not use third-party advertising or cross-site tracking cookies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Your choices</h2>
            <p>
              You can download a copy of your data at any time from Profile → Your data (JSON or CSV).
              You can delete your account from the same place: your name, email, password, photo, and
              payment handles are wiped and you are removed from all apartments. Shared expense history
              remains visible to your former roommates under the name &quot;Former roommate&quot; so their
              balances stay correct, but it no longer identifies you.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Data retention and security</h2>
            <p>
              Account data is kept while your account is active. Passwords are hashed with bcrypt.
              Connections use HTTPS. No system is perfectly secure, so please use a unique password for
              Rentify.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Children</h2>
            <p>Rentify is intended for adults managing shared housing costs. It is not directed at children under 13.</p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-black text-white">Changes and contact</h2>
            <p>
              If this policy changes, the updated version will be posted on this page with a new date.
              Questions about your data: email us at{" "}
              <a href="mailto:hello@rentify.app" className="text-[#82d0ad] hover:underline">
                hello@rentify.app
              </a>
              .
            </p>
          </section>
        </div>

        <footer className="text-[11px] text-zinc-600 flex flex-wrap gap-x-4 gap-y-1 pt-2">
          <Link href="/terms" className="hover:text-zinc-300">Terms</Link>
          <Link href="/tools/rent-split-calculator" className="hover:text-zinc-300">Rent Split Calculator</Link>
          <Link href="/tools/bill-split-calculator" className="hover:text-zinc-300">Bill Split Calculator</Link>
          <Link href="/splitwise-alternative" className="hover:text-zinc-300">Splitwise Alternative</Link>
          <Link href="/login" className="hover:text-zinc-300">Sign in</Link>
        </footer>
      </div>
    </main>
  );
}
