import type { Metadata, Viewport } from "next";
import "./globals.css";

// vinext 0.0.50 omits viewportFit. Emit one complete tag in the layout instead.
export const viewport: Viewport = { width: undefined, initialScale: undefined };

const SITE_URL = process.env.SITE_URL || "https://chaoyuan.icu";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "晶予｜专属水晶手串定制",
  description: "从 AI 能量测评、在线 DIY 到专属手串下单的一站式移动端体验。",
  icons: {
     icon: "/favicon.svg",
     shortcut: "/favicon.svg",
     apple: "/favicon.png",
  },
  openGraph: {
    title: "晶予｜专属水晶手串定制",
    description: "AI 能量测评 × 在线 DIY × 专属手串定制，一站式移动端体验。",
    url: SITE_URL,
    siteName: "晶予",
    locale: "zh_CN",
    type: "website",
    images: [{ url: "/assets/uploaded/01-home/02-hero-editorial.webp", width: 1600, height: 1200, alt: "晶予水晶手串" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "晶予｜专属水晶手串定制",
    description: "AI 能量测评 × 在线 DIY × 专属手串定制，一站式移动端体验。",
    images: ["/assets/uploaded/01-home/02-hero-editorial.webp"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" /></head>
      <body>{children}</body>
    </html>
  );
}
