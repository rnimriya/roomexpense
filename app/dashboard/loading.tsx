export default function Loading() {
  return (
    <div className="flex flex-col h-full bg-[#0c0e0e] text-zinc-50 relative pb-24 px-3 sm:px-6 pt-8 space-y-4">
      <div className="h-8 w-40 bg-zinc-900 rounded-lg animate-pulse" />
      <div className="h-36 bg-[#181a1b] border border-zinc-900 rounded-[28px] animate-pulse" />
      <div className="grid grid-cols-2 gap-3.5">
        <div className="h-32 bg-[#181a1b] border border-zinc-900 rounded-2xl animate-pulse" />
        <div className="h-32 bg-[#181a1b] border border-zinc-900 rounded-2xl animate-pulse" />
      </div>
      <div className="h-20 bg-[#181a1b] border border-zinc-900 rounded-[20px] animate-pulse" />
      <div className="h-20 bg-[#181a1b] border border-zinc-900 rounded-[20px] animate-pulse" />
    </div>
  );
}
