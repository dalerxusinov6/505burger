import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Onest, Unbounded } from "next/font/google";
import "./globals.css";
import Shop from "@/components/Shop";

const display = Unbounded({ subsets: ["latin", "cyrillic"], weight: ["600", "800"], variable: "--font-display" });
const body = Onest({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600", "700"], variable: "--font-body" });

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000",
  ),
  title: "505 Burger — burger va hot-doglar, tez yetkazib berish",
  description: "Burgerlar, hot-doglar va gazaklar. 1 km gacha bepul yetkazib berish.",
  icons: { icon: "/icon-burger.png", apple: "/icon-burger.png" },
  openGraph: { images: ["/logo.png"] },
};

export const viewport: Viewport = {
  themeColor: "#E3261F",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>
        <Shop>{children}</Shop>
      </body>
    </html>
  );
}
