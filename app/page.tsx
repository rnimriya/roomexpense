import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

/**
 * Rentify is an app, not a marketing site: "/" goes straight to the
 * dashboard when signed in, otherwise to the login page.
 */
export default async function HomePage() {
  const session = await getServerSession(authOptions);
  redirect(session?.user ? "/dashboard" : "/login");
}
