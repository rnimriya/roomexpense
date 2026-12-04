import type { MetadataRoute } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/activity",
          "/expense/",
          "/roommates",
          "/settle",
          "/profile",
          "/apartment/",
          "/invite/",
          "/forgot-password",
          "/reset-password",
          "/rent",
          "/grocery",
          "/reports",
          "/import",
          "/billing/",
          "/api/",
        ],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
