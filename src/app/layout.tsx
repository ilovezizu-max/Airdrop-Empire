import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Vazirmatn, JetBrains_Mono } from "next/font/google";
import { TonConnectProvider } from "@/components/TonConnectProvider";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TED Token | توکن TED تلگرام",
  description:
    "TED Token Telegram Mini App — 12-hour mining, missions, referral syndicate, and direct Telegram Bot integration.",
};

export const viewport: Viewport = {
  themeColor: "#06050b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} ${jetbrainsMono.variable} dark`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-red-500/40 selection:text-white">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <TonConnectProvider>{children}</TonConnectProvider>
      </body>
    </html>
  );
}
