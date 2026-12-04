"use client";

import { useState } from "react";
import { User } from "lucide-react";

/**
 * Avatar image with graceful fallback: if the photo URL is missing or
 * fails to load, show a generic user icon (never a name letter).
 */
export function SafeAvatarImage({
  src,
  alt,
  className = "h-full w-full object-cover rounded-full",
  iconClassName = "h-4 w-4 text-[#82d0ad]",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="flex h-full w-full items-center justify-center bg-zinc-900 rounded-full">
        <User className={iconClassName} />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      width={40}
      height={40}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
