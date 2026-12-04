/**
 * Client-side helper for surfacing server-action errors.
 *
 * In production builds Next.js redacts thrown server-action error messages
 * ("An error occurred in the Server Components render. The specific message
 * is omitted in production builds..."). Showing that raw text to users is
 * useless, so map it (and empty messages) to a friendly fallback while
 * letting real validation messages through.
 */
// Upper bound for any single money amount (cents). Keeps values far away
// from the Postgres Int (int4) limit so a huge keypad/OCR amount can never
// crash the insert with an overflow. Lives here (not in the "use server"
// actions file, which may only export async functions).
export const MAX_AMOUNT_CENTS = 100_000_000; // $1,000,000

export function actionErrorMessage(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (
    !msg ||
    msg.includes("Server Components render") ||
    msg.includes("digest property") ||
    msg.includes("omitted in production")
  ) {
    return fallback;
  }
  return msg;
}
