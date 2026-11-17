import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { GoogleAdsTag } from "@/components/analytics/GoogleAdsTag";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/config/site";

import "./globals.css";

// Fonts are self-hosted (SIL Open Font License) so builds never depend on Google Fonts.
const manrope = localFont({
  src: "./fonts/Manrope-latin-var.woff2",
  variable: "--font-manrope",
  weight: "200 800",
  display: "swap",
});

const dmSerif = localFont({
  src: [
    { path: "./fonts/DMSerifDisplay-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/DMSerifDisplay-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-dm-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f0e7d5",
};

/** Structured data so Google understands the brand (helps "heynanny" / "hey nanny" searches). */
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "HeyNanny",
      alternateName: ["Hey Nanny", "HeyNanny India", "Evernurture Care Technologies Private Limited"],
      legalName: "Evernurture Care Technologies Private Limited",
      url: SITE_URL,
      logo: `${SITE_URL}/assets/brand/hey-nanny-logo-navy.png`,
      email: "help@heynanny.in",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Site No. 31 K, No. 327/B, C V Raman Nagar, Railway Track Road",
        addressLocality: "Bengaluru",
        addressRegion: "Karnataka",
        postalCode: "560093",
        addressCountry: "IN",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "HeyNanny",
      alternateName: "Hey Nanny",
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-IN",
    },
    {
      "@type": "Service",
      name: "Nanny and Japa care services",
      serviceType: ["Live-in nanny", "Day nanny", "Japa care", "Flexi childcare"],
      provider: { "@id": `${SITE_URL}/#organization` },
      areaServed: ["Bengaluru", "Hyderabad", "Delhi NCR"],
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${manrope.variable} ${dmSerif.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
        {children}
        <GoogleAdsTag />
      </body>
    </html>
  );
}
