import type { MetadataRoute } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

// Public pages only — the app itself sits behind sign-in (see robots.ts).
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (
    path: string,
    priority: number,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "monthly"
  ) => ({
    url: `${BASE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  });
  return [
    page("/login", 1),
    page("/register", 0.8),
    page("/tools/rent-split-calculator", 0.9, "weekly"),
    page("/tools/bill-split-calculator", 0.9, "weekly"),
    page("/splitwise-alternative", 0.9, "weekly"),
    page("/privacy", 0.4, "yearly"),
    page("/terms", 0.4, "yearly"),
  ];
}
