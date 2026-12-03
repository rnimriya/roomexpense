export default function Loading() {
  return (
    <div className="min-h-screen bg-[#07090d] px-[18px] pt-[22px] pb-[110px] min-[861px]:px-9 min-[861px]:pt-8">
      <div className="mx-auto w-full max-w-[1060px] space-y-[18px]">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-[rgba(255,255,255,0.06)]" />
        <div className="grid gap-[18px] min-[861px]:grid-cols-[1.5fr_1fr]">
          <div className="h-64 animate-pulse rounded-[22px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)]" />
          <div className="h-64 animate-pulse rounded-[22px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)]" />
        </div>
        <div className="h-[74px] animate-pulse rounded-[17px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)]" />
        <div className="h-[74px] animate-pulse rounded-[17px] border border-[rgba(255,255,255,0.09)] bg-[rgba(255,255,255,0.045)]" />
      </div>
    </div>
  );
}
