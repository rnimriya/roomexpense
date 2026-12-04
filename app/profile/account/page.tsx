import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AccountForm } from "./AccountForm";
import { SecurityForm } from "../security/SecurityForm";

export default async function AccountSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: currentUserId },
    select: {
      name: true,
      email: true,
      phone: true,
      image: true,
      password: true,
      venmoHandle: true,
      cashAppHandle: true,
      zelleHandle: true,
      upiId: true,
      apartmentMembers: {
        select: {
          isAdmin: true,
          apartment: { select: { id: true, name: true, currency: true } },
        },
        orderBy: { joinedAt: "asc" },
        take: 1,
      },
    },
  });

  const membership = user?.apartmentMembers?.[0];
  const apartment = membership?.apartment;

  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24">
      <div className="pt-8 pb-4 px-3 sm:px-6 flex items-center gap-4 bg-[#0c0e0e]/80 backdrop-blur-md z-40 shrink-0">
        <Link href="/profile" className="p-2 rounded-full hover:bg-zinc-900 transition-colors" aria-label="Back"><ArrowLeft className="h-5 w-5 text-zinc-400" />
        </Link>
        <span className="font-extrabold text-white text-base tracking-wide text-left">Account Information</span>
      </div>

      <div className="px-3 py-6 sm:px-6 space-y-6 text-left">
        <div className="space-y-4">
          <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">personal details</p>
          <AccountForm
            initialName={user?.name || ""}
            initialPhone={user?.phone || ""}
            email={user?.email || ""}
            apartmentId={apartment?.id ?? null}
            initialCurrency={apartment?.currency || "USD"}
            isAdmin={membership?.isAdmin ?? false}
            initialImage={user?.image || ""}
            initialVenmo={user?.venmoHandle || ""}
            initialCashApp={user?.cashAppHandle || ""}
            initialZelle={user?.zelleHandle || ""}
            initialUpi={user?.upiId || ""}
          />
        </div>

        <div className="space-y-4 pt-4">
          <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">change password</p>
          <SecurityForm hasPassword={Boolean(user?.password)} />
          <p className="text-[8px] text-zinc-600">
            Sessions are signed tokens that expire after 7 days. Changing your password does not sign out other devices.
          </p>
        </div>

        {apartment && (
          <div className="space-y-4 pt-4">
            <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em] block mb-2">apartment group</p>
            <div className="bg-[#181a1b] border border-zinc-900 rounded-[20px] p-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-extrabold text-zinc-150 text-xs uppercase tracking-wider">Group Name</h4>
                  <p className="text-[10px] text-[#82d0ad] font-bold mt-1 uppercase tracking-wider">{apartment.name}</p>
                </div>
                <span className="text-[8px] font-black text-zinc-400 bg-zinc-900 border border-zinc-850 px-2 py-0.5 rounded uppercase tracking-wider">
                  ACTIVE
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
