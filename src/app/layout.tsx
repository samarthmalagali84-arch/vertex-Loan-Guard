import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers/providers";
import { SiteFrame } from "@/components/shell/site-frame";
import { AnimatedBackground } from "@/components/background/animated-background";
import { Preloader } from "@/components/preloader/preloader";
import { siteConfig } from "@/data/config";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: siteConfig.title,
    template: `%s | ${siteConfig.title}`,
  },
  description: siteConfig.description.long,
  keywords: siteConfig.keywords,
  authors: [{ name: siteConfig.author, url: siteConfig.siteUrl }],
  creator: siteConfig.author,
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.siteUrl,
    title: siteConfig.title,
    description: siteConfig.description.long,
    siteName: siteConfig.title,
    images: [
      {
        url: siteConfig.getOgImage(),
        width: 1200,
        height: 630,
        alt: siteConfig.title,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description.short,
    images: [siteConfig.getOgImage()],
    creator: "@vertex_defense",
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased selection:bg-brand selection:text-black">
        <Providers>
          {/* Animated Ambient Space Canvas */}
          <AnimatedBackground />

          {/* Intro Loading Sequence */}
          <Preloader />

          {/* Unified Shell Frame (Header, Nav, Footer, Floating Buttons) */}
          <SiteFrame>{children}</SiteFrame>
        </Providers>
      </body>
    </html>
  );
}
