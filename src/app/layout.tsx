import type { Metadata, Viewport } from "next";
// Self-hosted through @fontsource: nothing is fetched at build time.
import "@fontsource/anton/400.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/400-italic.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";

import { identity, seo } from "@/content/site";
import { getSiteUrl, isPreviewDeployment } from "@/lib/site-url";
import "./globals.css";

/*
 * Anton for display, IBM Plex Sans for reading, IBM Plex Mono for figures,
 * labels and the clock. See the @theme block in globals.css.
 */

/*
 * The <title> is the single heaviest on-page ranking signal for a name query,
 * and this one is built to be exactly that: the name first, unadorned, then
 * the role. No site-name suffix, no separator noise — Google rewrites titles
 * it judges to be padded, and the rewrite is always worse than the original.
 */
const title = `${identity.name} — ${identity.role}`;

/*
 * Preview deploys must never be indexed. Two of them ranking alongside the
 * real domain is a duplicate-content split, and the .vercel.app hostname will
 * sometimes win, which is the worst of both outcomes.
 */
const indexable = !isPreviewDeployment();

export const metadata: Metadata = {
  // Must be absolute, or the og:image URL resolves against nothing and every
  // scraper silently drops the preview. It also anchors `alternates.canonical`
  // below — a canonical pointing at the wrong origin is worse than none.
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: title,
    template: `%s — ${identity.name}`,
  },
  description: seo.description,
  keywords: [...seo.keywords],
  authors: [{ name: identity.name, url: getSiteUrl() }],
  creator: identity.name,
  publisher: identity.name,
  applicationName: identity.name,
  category: "technology",
  alternates: { canonical: "/" },
  // The image itself comes from app/opengraph-image.tsx — Next injects the
  // og:image, dimensions and type tags from that file automatically.
  openGraph: {
    type: "profile",
    firstName: "Shaxzod",
    lastName: "Eshonov",
    username: "shaxzodeshonov",
    siteName: identity.name,
    title,
    description: seo.description,
    url: "/",
    locale: "en_US",
  },
  // Without summary_large_image, X renders a small square thumbnail instead
  // of the full-width card.
  twitter: {
    card: "summary_large_image",
    title,
    description: seo.description,
    creator: "@shaxzod_e",
    site: "@shaxzod_e",
  },
  // Stops iOS Safari turning the phone number and address in the schema into
  // auto-styled links that fight the design.
  formatDetection: { telephone: false, address: false, email: false },
  robots: {
    index: indexable,
    follow: indexable,
    googleBot: {
      index: indexable,
      follow: indexable,
      "max-image-preview": "large",
      // Let Google use the whole snippet and full video previews rather than
      // truncating to its default. Costs nothing, occasionally wins the click.
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  // Omitted entirely when the env var is unset — an empty content="" here can
  // fail Search Console's check rather than merely being ignored.
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <body className="bg-paper text-ink antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-sm focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-paper"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
