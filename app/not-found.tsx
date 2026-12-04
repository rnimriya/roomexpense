import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0c0e0e] text-zinc-50 px-3 sm:px-6 text-center">
      <span className="text-xl font-black tracking-[0.25em] text-[#82d0ad] uppercase mb-6">RENTIFY</span>
      <h1 className="text-2xl font-black text-white mb-2">Page Not Found</h1>
      <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mb-6">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        href="/dashboard"
        className="h-12 px-6 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] rounded-xl font-bold text-sm flex items-center justify-center"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}
