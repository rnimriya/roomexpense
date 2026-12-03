import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/Providers";
import { AppLayoutWrapper } from "@/components/AppLayoutWrapper";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app"),
  title: "Rentify",
  description: "Split expenses easily",
  applicationName: "Rentify",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Rentify",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    siteName: "Rentify",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0e0e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} dark h-full`}>
      <body className="font-sans min-h-full bg-black text-white">
        <Providers>
          <AppLayoutWrapper>
            {children}
          </AppLayoutWrapper>
          <Toaster theme="dark" />
          <ServiceWorkerRegister />
        </Providers>
      </body>
    </html>
  );
}
