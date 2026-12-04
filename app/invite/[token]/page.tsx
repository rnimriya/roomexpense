import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { InviteConfirm } from "./InviteConfirm";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const session = await getServerSession(authOptions);
  const { token } = await params;

  if (!session || !session.user) {
    redirect(`/login?callbackUrl=/invite/${token}`);
  }

  const userId = (session.user as { id?: string }).id;
  if (!userId) redirect("/login");

  const apartment = await prisma.apartment.findUnique({
    where: { inviteLinkToken: token },
    select: { id: true, name: true, inviteExpiresAt: true },
  });

  const expired =
    !apartment || (apartment.inviteExpiresAt !== null && apartment.inviteExpiresAt.getTime() < Date.now());

  const alreadyMember = apartment
    ? Boolean(
        await prisma.apartmentMember.findUnique({
          where: { apartmentId_userId: { apartmentId: apartment.id, userId } },
        })
      )
    : false;

  return (
    <div className="flex flex-col min-h-screen bg-[#0c0e0e] text-zinc-50 relative overflow-hidden px-3 sm:px-6 pb-8 pt-10 justify-between">
      <div className="text-center pt-4">
        <span className="text-xl font-black tracking-[0.25em] text-[#82d0ad] uppercase">RENTIFY</span>
        <div className="h-0.5 w-10 bg-[#82d0ad] mx-auto mt-1.5 rounded-full" />
      </div>

      <div className="max-w-sm mx-auto w-full bg-[#181a1b] border border-zinc-900 rounded-[24px] p-6.5 my-auto shadow-2xl text-center">
        {expired ? (
          <>
            <h1 className="text-xl font-black text-white mb-2">Invite Link Expired</h1>
            <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs mx-auto mb-6">
              This invite link is no longer valid. Ask an apartment admin for a fresh link.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-black text-white mb-2">You&apos;re Invited</h1>
            <p className="text-[11px] text-zinc-400 leading-relaxed max-w-xs mx-auto mb-6">
              {alreadyMember
                ? `You are already a member of ${apartment!.name}.`
                : `Join ${apartment!.name} to start splitting bills with your roommates.`}
            </p>
            <InviteConfirm token={token} apartmentName={apartment!.name} alreadyMember={alreadyMember} />
          </>
        )}
      </div>

      <div className="text-center text-[8px] font-bold tracking-[0.18em] text-zinc-600 max-w-xs mx-auto leading-relaxed pt-4">
        © 2026 RENTIFY. SPLIT BILLS, NOT FRIENDSHIPS.
      </div>
    </div>
  );
}
