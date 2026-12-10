import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SessionProvider } from "@/components/session-provider";

import "./globals.css";

/**
 * Fonts are loaded by the browser via a stylesheet link rather than through
 * `next/font`, deliberately.
 *
 * `next/font` downloads and self-hosts at build time. That makes the build fail
 * when Google Fonts is unreachable — which it is in some CI and sandbox
 * environments — for a problem that only affects typography. A stylesheet link
 * with real system fallbacks degrades instead of blocking a deploy.
 */
const FONTS =
  "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap";

export const metadata: Metadata = {
  title: {
    default: "Venora — corporate event venues in Leicester",
    template: "%s · Venora",
  },
  description:
    "Describe your weekday event once. Venora matches verified Leicester venues, gets itemised quotes, and shows you the real cost before you commit.",
  metadataBase: new URL("https://venora-brown.vercel.app"),
  openGraph: {
    title: "Venora — corporate event venues in Leicester",
    description:
      "Weekday events for 10–100 people. Verified venues, itemised quotes, costs calculated before you commit.",
    locale: "en_GB",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5F0" },
    { media: "(prefers-color-scheme: dark)", color: "#090C14" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS} />
        <script
          // Set the theme before paint so a dark-mode reader never sees a white flash.
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('venora:theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <SessionProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-cobalt focus:px-4 focus:py-2 focus:text-white"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
        </SessionProvider>
      </body>
    </html>
  );
}
