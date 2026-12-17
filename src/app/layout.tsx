import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { MainLayout } from "@/components/layout/main-layout";
import { displayFont, interfaceFont } from "@/components/brand/fonts";

// Viewport configuration for Lighthouse SEO 100/100
// Next.js 14+ requires viewport in separate export from metadata
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  // Browser chrome (mobile address bar, PWA title bar) takes the paper tone.
  themeColor: '#FBF9F4',
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://heypsych.com"
  ),
  title: {
    default: "HeyPsych | Mental health, made clearer",
    template: "%s | HeyPsych",
  },
  description:
    "Understand mental health conditions, compare treatments and medications, find care, and explore the work of a mental health practice. Plain language, reviewed by clinicians, free.",
  keywords:
    "mental health, psychiatry, therapy, EHR, practice management, mental health apps, find psychiatrist, compare treatments",
  authors: [{ name: "HeyPsych Team" }],
  openGraph: {
    images: [
      {
        url: "/images/og/heypsych.png?v=20261216",
        width: 1200,
        height: 630,
        alt: "HeyPsych, mental health made clearer: the two-leaf HeyPsych logo beside an original illustration of a person in profile among leaves.",
      },
    ],
    title: "HeyPsych | Mental health, made clearer",
    description:
      "Understand mental health conditions, compare treatments and medications, find care, and explore the work of a mental health practice.",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    images: [
      {
        url: "/images/og/heypsych.png?v=20261216",
        width: 1200,
        height: 630,
        alt: "HeyPsych, mental health made clearer: the two-leaf HeyPsych logo beside an original illustration of a person in profile among leaves.",
      },
    ],
    card: "summary_large_image",
    title: "HeyPsych | Mental health, made clearer",
    description:
      "Conditions, treatments, care and the work of a practice, in plain language.",
  },
  // Icons. Every file is rendered from the one brand mark
  // (src/components/brand/Wordmark.tsx), so whichever one a browser or Google
  // picks, it is the same two leaves. Google Search requires a square icon at a
  // multiple of 48px: the 48/96/192 PNGs satisfy that; the SVG keeps tabs
  // crisp on high-density screens; the .ico is the legacy fallback.
  // Version tag forces browsers to drop a cached old icon after a rebrand;
  // bump it whenever the icon files change.
  icons: {
    icon: [
      { url: "/favicon.ico?v=20261216", sizes: "48x48" },
      { url: "/favicon.svg?v=20261216", type: "image/svg+xml" },
      { url: "/favicon-48x48.png?v=20261216", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png?v=20261216", sizes: "96x96", type: "image/png" },
      { url: "/favicon-192x192.png?v=20261216", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png?v=20261216", sizes: "180x180" },
    shortcut: "/favicon.ico?v=20261216",
  },
  manifest: "/site.webmanifest?v=20261216",
  applicationName: "HeyPsych",
  appleWebApp: { title: "HeyPsych", statusBarStyle: "default" },
  // The commit this build came from, so the production integrity check
  // (scripts/verify/production-integrity.mjs) can tell which release is live.
  other: { "hp-release": process.env.VERCEL_GIT_COMMIT_SHA || "local" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${interfaceFont.variable}`}>
      <body className={interfaceFont.className} suppressHydrationWarning>
        <QueryProvider>
          <MainLayout>{children}</MainLayout>
        </QueryProvider>
        <Analytics />
        {/* Speed Insights is billed per data point; a 25% sample is still
            plenty to see Core Web Vitals trends. */}
        <SpeedInsights sampleRate={0.25} />
      </body>
    </html>
  );
}
