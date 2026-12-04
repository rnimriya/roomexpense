"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0c0e0e] text-zinc-50 px-3 sm:px-6 text-center">
      <h1 className="text-2xl font-black text-white mb-2">Something went wrong</h1>
      <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mb-6">
        An unexpected error occurred. Please try again — your data is safe.
      </p>
      <button
        type="button"
        onClick={reset}
        className="h-12 px-6 bg-[#82d0ad] text-zinc-950 hover:bg-[#71bda0] rounded-xl font-bold text-sm cursor-pointer"
      >
        Try Again
      </button>
    </div>
  );
}
