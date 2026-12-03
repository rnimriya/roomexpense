import { headers } from "next/headers";

/**
 * In-memory rate limiter (per server instance). Bounded: stale buckets are
 * pruned so the map cannot grow forever. For multi-instance limits, move
 * this to Redis/Upstash (needs owner-provided credentials).
 */
const rateLimitMap = new Map<string, number[]>();
const MAX_BUCKETS = 5000;

function prune(now: number, windowMs: number) {
  if (rateLimitMap.size <= MAX_BUCKETS) return;
  for (const [key, ts] of rateLimitMap) {
    const active = ts.filter((t) => now - t < windowMs);
    if (active.length === 0) rateLimitMap.delete(key);
    else rateLimitMap.set(key, active);
  }
}

export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  prune(now, windowMs);
  const timestamps = (rateLimitMap.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= limit) {
    rateLimitMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return true;
}

/**
 * Checks if the caller has exceeded the action rate limit.
 * Defaults to 10 requests per 1 minute window.
 */
export async function enforceRateLimit(limit = 10, windowMs = 60000) {
  const headersList = await headers();
  const forwarded = headersList.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0]?.trim() || "local_ip";
  if (!checkRateLimit(`action:${ip}`, limit, windowMs)) {
    throw new Error("Too many requests. Please wait a moment before trying again.");
  }
}
