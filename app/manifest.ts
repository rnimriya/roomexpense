import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rentify",
    short_name: "Rentify",
    description: "Split bills, track balances, and settle up with roommates.",
    start_url: "/",
    display: "standalone",
    background_color: "#0c0e0e",
    theme_color: "#0c0e0e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
