import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import { Providers } from "@/components/providers";
import { ThemeScript } from "@/components/layout/theme-script";
import "./globals.css";

// Fonts are downloaded at build time and self-hosted: no requests to Google from browsers.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Space_Grotesk({ variable: "--font-display-face", subsets: ["latin"], weight: ["500", "600", "700"] });

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "VeilSearch: private search", template: "%s · VeilSearch" },
  description: "A private metasearch engine. Many engines, no tracking, no ads, spam filtered out.",
  applicationName: "VeilSearch",
  referrer: "no-referrer",
  robots: { index: true, follow: true },
  alternates: { types: { "application/opensearchdescription+xml": [{ url: "/opensearch.xml", title: "VeilSearch" }] } },
  openGraph: { title: "VeilSearch", description: "Search the web. Leave no trace.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07080c" },
    { media: "(prefers-color-scheme: light)", color: "#f7f7fb" },
  ],
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable} ${display.variable} antialiased`} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-svh bg-bg text-fg">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-bg-elevated focus:px-4 focus:py-2">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
