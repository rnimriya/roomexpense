import { redirect } from "next/navigation";

/**
 * Rentify is an app, not a marketing site. The edge proxy (proxy.ts)
 * handles "/" — signed-in users to /dashboard, everyone else to /login —
 * so this page is only a static fallback.
 */
export default function HomePage() {
  redirect("/login");
}
