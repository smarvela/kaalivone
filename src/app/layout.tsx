import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { Analytics } from "@/components/Analytics";
import { SiteFooter, SiteHeader } from "@/components/Chrome";
import { getMessages } from "@/i18n";
import { palettes, themeInitScript } from "@/lib/theme";
import { ATTRIBUTION } from "@/lib/types";
import "./globals.css";

const sans = Source_Sans_3({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kaalivone",
  description:
    "Tekojen vaalikone eduskuntavaaleihin 2027. Vertaa vastauksiasi istuvien kansanedustajien toteutuneisiin täysistuntoäänestyksiin.",
};

export const viewport: Viewport = {
  themeColor: palettes.dark.themeColor,
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const t = getMessages();
  return (
    <html lang="fi" className={`dark ${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen font-sans text-ink">
        <a
          href="#sisalto"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2"
        >
          {t.skipToContent}
        </a>
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
        <SiteHeader />
        <main id="sisalto" className="mx-auto max-w-wide px-4 py-4 sm:py-12">
          {children}
        </main>
        <SiteFooter attribution={ATTRIBUTION} />
      </body>
    </html>
  );
}
