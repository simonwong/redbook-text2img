import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Header } from "@/components/header";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { baseMetadata } from "@/lib/seo-config";
import "./globals.css";
import { cn } from "@/lib/utils";

const gaId = process.env.NEXT_PUBLIC_GA_ID;

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  ...baseMetadata,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "小红书图片生成器",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
    { color: "#0f1011", media: "(prefers-color-scheme: dark)" },
  ],
  viewportFit: "cover",
  width: "device-width",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      className={cn("font-sans", inter.variable)}
      lang="zh-CN"
      suppressHydrationWarning
    >
      <head>
        <link
          href="/icon-maskable-512.png"
          rel="apple-touch-icon"
          sizes="512x512"
        />
      </head>
      <body>
        <a
          className="focus:border-border focus:bg-surface focus:text-ink focus:outline-focus sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:border focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:shadow-md focus:outline focus:outline-2 focus:outline-offset-2"
          href="#main-content"
        >
          跳至主内容
        </a>
        {/* 布局壳单独一层：弹层 Portal 会往 body 末尾追加容器，
            若 body 本身是 flex-col + gap，容器出现/消失会让整页多出一格 gap 而闪动 */}
        <div className="flex h-dvh max-h-dvh flex-col gap-2 px-3 pt-2">
          <ThemeProvider>
            <TooltipProvider>
              <Header />
              <main
                className="flex-1 overflow-y-auto focus:outline-none"
                id="main-content"
                tabIndex={-1}
              >
                {children}
              </main>
            </TooltipProvider>
          </ThemeProvider>
        </div>
        <Analytics />
        {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
      </body>
    </html>
  );
}
