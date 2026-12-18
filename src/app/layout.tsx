import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Crimson_Pro,
  Playfair_Display,
  EB_Garamond,
  Lora,
  Jost,
} from "next/font/google";
import "./globals.css";
import { SITE_URL, SITE_DESCRIPTION_HU } from "@/lib/site";
import { getOgImage } from "@/lib/og";
import { themeToCssVars, type Theme } from "@/lib/theme";
import themeJson from "@content/theme.json";

// Every font the admin may choose is loaded once as a CSS variable; the
// theme's role variables (--font-display / --font-body / --font-ui) point at
// one of them. Only the two defaults are preloaded — a font that is not
// referenced in the produced CSS is never downloaded by the browser.
const cormorant = Cormorant_Garamond({
  // latin-ext covers Hungarian ő/ű/Ő/Ű — without it those glyphs fall back
  // to the system serif, breaking mixed-font rendering mid-word.
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-cormorant",
});

const crimson = Crimson_Pro({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-crimson",
});

const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-playfair",
});

const ebgaramond = EB_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-ebgaramond",
});

const lora = Lora({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-lora",
});

const jost = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-jost",
});

const fontVariables = [cormorant, crimson, playfair, ebgaramond, lora, jost]
  .map((font) => font.variable)
  .join(" ");

// Preview deployments are public, non-production mirrors — keep them out of
// search engines and link previews' caches.
const isPreviewDeploy = process.env.VERCEL_ENV === "preview";
const ogImage = getOgImage();

// Site default is Hungarian (matches LanguageProvider default); the client
// TitleManager swaps title/lang on language switch.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Elek Petra — Szoprán",
  description:
    SITE_DESCRIPTION_HU,
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "Elek Petra",
    title: "Elek Petra — Szoprán",
    description: SITE_DESCRIPTION_HU,
    locale: "hu_HU",
    alternateLocale: ["en_US"],
    images: [
      {
        url: ogImage.path,
        width: ogImage.width,
        height: ogImage.height,
        alt: ogImage.alt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Elek Petra — Szoprán",
    description: SITE_DESCRIPTION_HU,
    images: [{ url: ogImage.path, alt: ogImage.alt }],
  },
  robots: isPreviewDeploy
    ? { index: false, follow: false }
    : { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0e1c30",
};

// Only facts the site itself states — no invented awards, venues or events.
const personId = `${SITE_URL}/#person`;
const websiteId = `${SITE_URL}/#website`;

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": personId,
      name: "Elek Petra",
      alternateName: "Petra Elek",
      jobTitle: "Szoprán énekesnő",
      description: "Soprano",
      url: SITE_URL,
      image: [`${SITE_URL}/portrait.jpg`],
      sameAs: ["https://www.instagram.com/elektra.579"],
      knowsAbout: ["Klasszikus éneklés", "Opera", "Oratórium", "Dalének"],
      mainEntityOfPage: { "@type": "ProfilePage", "@id": `${SITE_URL}/#page` },
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: "Elek Petra — Szoprán",
      url: SITE_URL,
      inLanguage: ["hu", "en"],
      publisher: { "@id": personId },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Palette + type roles come from content/theme.json at build time. Inline
  // custom properties on <html> beat the :root fallbacks in globals.css; the
  // admin's draft preview overrides the same properties client-side.
  const themeStyle = themeToCssVars(themeJson as Theme) as React.CSSProperties;
  return (
    <html lang="hu" className={fontVariables} style={themeStyle}>
      <body>
        {/* Video thumbnails (i.ytimg.com) load with the page; the
            youtube-nocookie embed only loads after a click. React hoists
            these into <head>. */}
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://www.youtube-nocookie.com" />
        <link rel="dns-prefetch" href="https://www.youtube-nocookie.com" />
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}