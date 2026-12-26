import type { Metadata, Viewport } from "next";
import SupabaseSyncProvider from "@/components/SupabaseSyncProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "冒険ルート - ミッション管理アプリ",
  description: "ASD/ADHDのお子様向け、自己肯定感を高めるためのミッション管理アプリ",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "冒険ルート",
  },
};

export const viewport: Viewport = {
  themeColor: "#F9F9FB",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      </head>
      <body className="antialiased min-h-[100dvh] bg-background-light text-text-main">
        <SupabaseSyncProvider>
          <main className="max-w-md mx-auto min-h-[100dvh] shadow-lg bg-white relative flex flex-col">
            {children}
          </main>
        </SupabaseSyncProvider>
      </body>
    </html>
  );
}
