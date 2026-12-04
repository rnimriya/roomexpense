import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/**
 * Edge auth gate + root redirect.
 * "/" resolves at the edge (no server function, no DB): signed-in users go
 * to /dashboard, everyone else to /login. Protected app routes require a
 * valid NextAuth JWT, same as before.
 */
export default async function proxy(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(token ? "/dashboard" : "/login", req.url)
    );
  }

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set(
      "callbackUrl",
      pathname + req.nextUrl.search
    );
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/expense/:path*",
    "/settle/:path*",
    "/activity/:path*",
    "/roommates/:path*",
    "/invite/:path*",
    "/apartment/:path*",
    "/rent/:path*",
    "/grocery/:path*",
    "/reports/:path*",
    "/import/:path*",
    "/billing/:path*",
    "/profile/:path*",
  ],
};
