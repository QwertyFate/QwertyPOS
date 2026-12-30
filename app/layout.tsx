import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Fraunces, Public_Sans } from "next/font/google";
import { getLang } from "@/lib/i18n";
import { I18nProvider } from "./i18n-provider";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "QwertyPOS",
  description: "QwertyPOS — punto de baligya sa tindahan",
  applicationName: "QwertyPOS",
  // Add-to-home-screen: app/manifest.ts supplies the manifest (auto-linked),
  // app/icon.png the favicon, app/apple-icon.png the iOS icon, and appleWebApp
  // makes iOS launch the till full-screen from the home screen.
  appleWebApp: {
    capable: true,
    title: "QwertyPOS",
    statusBarStyle: "default",
  },
  // Next emits mobile-web-app-capable for `capable`; older iOS (pre-15.4) still
  // needs the apple-prefixed meta to open full-screen from the home screen.
  other: { "apple-mobile-web-app-capable": "yes" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#f5f0e6",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // The language chosen in Admin → Setting. Falls back to Cebuano when the
  // database is unreachable, so the error screen still renders.
  const lang = await getLang();

  return (
    <html lang={lang} className={`${fraunces.variable} ${publicSans.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}

