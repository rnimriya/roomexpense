export default function Loading() {
  return (
    <div className="flex flex-col md:flex-row h-full bg-[#0c0e0e] text-zinc-50 relative pb-24 md:pb-0">
      <div className="hidden md:block w-[232px] shrink-0 bg-[#181a1b] border-r border-zinc-800" />
      <div className="flex-1 px-6 py-6 md:px-8 md:py-7 max-w-[1200px] mx-auto w-full">
        <div className="h-8 w-52 bg-zinc-900 rounded-lg animate-pulse mb-[22px]" />
        <div className="grid gap-4 md:grid-cols-[5fr_7fr] items-start">
          <div className="grid gap-4">
            <div className="h-48 bg-[#181a1b] border border-zinc-800 rounded-2xl animate-pulse" />
            <div className="h-40 bg-[#181a1b] border border-zinc-800 rounded-2xl animate-pulse" />
            <div className="h-52 bg-[#181a1b] border border-zinc-800 rounded-2xl animate-pulse" />
          </div>
          <div className="h-96 bg-[#181a1b] border border-zinc-800 rounded-2xl animate-pulse" />
        </div>
      </div>
    </div>
  );
}
