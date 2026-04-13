import type { Metadata } from "next";
import demoConfig from "../../demo.config";
import { LongLoadingHost } from "@/components/long-loading-overlay";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Asphodel",
  description: "Your scattered thoughts, finally understood.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/asphodel_a.png", type: "image/png", sizes: "2048x2048" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/asphodel_a.png"],
  },
};

export function generateViewport() {
  return { themeColor: "#000000" };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        {demoConfig.long_loading ? <LongLoadingHost /> : null}
        {children}
      </body>
    </html>
  );
}
