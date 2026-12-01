import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://fishmap.in"),
  title: {
    default: "FishMap India | Crowdsourced Fishing Map of India",
    template: "%s | FishMap India",
  },
  description:
    "Discover verified fishing spots, approved angling beats, and native fish species across Indian rivers, lakes, reservoirs, and coastlines.",
  keywords: [
    "fishing map india",
    "angling india",
    "mahseer fishing",
    "rohu fishing",
    "indian freshwater fish",
    "fishing spots near me",
    "fish species database india",
  ],
  authors: [{ name: "FishMap India Team" }],
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/logo-icon.png", type: "image/png" },
    ],
    apple: "/logo-mark.png",
  },
  openGraph: {
    title: "FishMap India | Crowdsourced Fishing Map of India",
    description:
      "Interactive map of approved fishing spots and native fish species across Indian rivers and lakes.",
    url: "https://fishmap.in",
    siteName: "FishMap India",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "FishMap Explore Logo",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 selection:bg-teal-700 selection:text-white">
        {children}
      </body>
    </html>
  );
}
