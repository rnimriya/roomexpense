import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, HelpCircle } from "lucide-react";

export default async function HelpSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const faqs = [
    {
      q: "How do Equal Splits work?",
      a: "Equal splits take the total cost of the expense and divide it evenly among all members in the apartment. For example, a $60 grocery bill with 3 roommates creates a $20 share for each."
    },
    {
      q: "How do I pay my roommate back?",
      a: "On the Settle screen you can open Venmo, Cash App, or UPI with the amount prefilled (if your roommate saved their handle in their profile), copy their Zelle details, or pay any other way and record the payment so balances stay correct."
    },
    {
      q: "What is a Phantom Roommate?",
      a: "A phantom profile allows you to track splits for a roommate who hasn't registered an account yet. Once they register using their email, their profile will link and sync automatically."
    },
    {
      q: "What are the subscription tiers?",
      a: "Free includes up to 3 members and unlimited expenses — core splitting is free forever. Premium is one flat price for the whole household ($4.98/month or $39.99/year, one person pays) and adds unlimited members, CSV import and security-deposit tracking. New households get a 7-day free Premium trial."
    },
    {
      q: "How do I split rent fairly?",
      a: "Use the Rent Split tool (Profile → Rent Split Calculator) to split by room size, by income, equally, or prorated for someone who moved in or out mid-month — then create the rent expense in one tap."
    }
  ];

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      {/* Header */}
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide text-left">Help & Support</span>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-6 text-left">
        <div className="space-y-4">
          <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">
            frequently asked questions
          </p>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div key={idx} className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4 space-y-2">
                <h4 className="font-extrabold text-zinc-150 text-xs flex items-start gap-2">
                  <HelpCircle className="h-4.5 w-4.5 text-[#82d0ad] shrink-0 mt-0.5" />
                  <span>{faq.q}</span>
                </h4>
                <p className="text-[10px] text-zinc-450 leading-relaxed pl-6.5">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
