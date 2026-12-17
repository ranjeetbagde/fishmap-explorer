import type { Metadata, Viewport } from "next";
import { ExternalLink } from "lucide-react";
import "./globals.css";

const SITE_URL = "https://fishmap.bagdeenterprises.in";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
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
    url: SITE_URL,
    siteName: "FishMap India",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "FishMap India Logo",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "FishMap India | Crowdsourced Fishing Map of India",
    description:
      "Interactive map of approved fishing spots and native fish species across Indian rivers and lakes.",
    images: ["/logo.png"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "FishMap India",
      description:
        "Crowdsourced fishing map of India — approved angling spots and native fish species across rivers, lakes, reservoirs and coastlines.",
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "BlockGenius Technology",
      url: "https://bagdeenterprises.in",
      logo: `${SITE_URL}/logo.png`,
      founder: { "@type": "Person", name: "Ranjeet Bagde" },
    },
  ],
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <footer className="w-full border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-600">
          <span>© FishMap India | Developed by BlockGenius Technology (A Unit of Bagde Enterprises)</span>{" "}
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>{" "}
          <a
            href="https://github.com/ranjeetbagde/fishmap-india"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline focus:outline-none focus:ring-2 focus:ring-teal-600 rounded"
          >
            GitHub
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </footer>
      </body>
    </html>
  );
}
