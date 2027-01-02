import type { Metadata, Viewport } from "next";
import { GlobalAlertDialog } from "@repo/ui/components/alert-dialog";
import { Toaster } from "@repo/ui/components/sonner";
import { TooltipProvider } from "@repo/ui/components/tooltip";
import { cn } from "cn";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

import { DesktopMenuListener } from "#/components/desktop-menu-listener.tsx";
import { DesktopUpdateBanner } from "#/components/desktop-update-banner.tsx";
import { ThemeProvider } from "#/components/theme-provider.tsx";
import { pageMetadata } from "#/lib/page-metadata.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { ORPCReactProvider } from "#/orpc/react.tsx";

import "./styles/globals.css";

const { openGraph, twitter } = pageMetadata({
  description: siteConfig.description,
  path: "/",
  video: true, // if: init
});

export const metadata: Metadata = {
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.author.name, url: siteConfig.author.url }],
  creator: siteConfig.author.name,
  description: siteConfig.description,
  icons: [
    {
      rel: "icon",
      sizes: "96x96",
      type: "image/png",
      url: "/favicon/favicon-96x96.png",
    },
    {
      rel: "icon",
      type: "image/svg+xml",
      url: "/favicon/favicon.svg",
    },
    {
      rel: "shortcut icon",
      url: "/favicon/favicon.ico",
    },
    {
      rel: "apple-touch-icon",
      sizes: "180x180",
      url: "/favicon/apple-touch-icon.png",
    },
    {
      rel: "manifest",
      url: "/favicon/site.webmanifest",
    },
  ],
  metadataBase: new URL(siteConfig.url),
  openGraph,
  other: {
    "apple-mobile-web-app-title": siteConfig.shortName,
  },
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  twitter,
};

export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
  themeColor: [
    { color: "white", media: "(prefers-color-scheme: light)" },
    { color: "black", media: "(prefers-color-scheme: dark)" },
  ],
};

const RootLayout = (props: LayoutProps<"/">) => (
  <html lang="en" className={cn(GeistSans.variable, GeistMono.variable)} suppressHydrationWarning>
    <body className="bg-background text-foreground font-sans antialiased">
      <ThemeProvider>
        <TooltipProvider>
          <ORPCReactProvider>{props.children}</ORPCReactProvider>
          <Toaster />
          <GlobalAlertDialog />
          {
            // if: desktop
          }
          <DesktopMenuListener />
          <DesktopUpdateBanner />
          {
            // end: desktop
          }
        </TooltipProvider>
      </ThemeProvider>
    </body>
  </html>
);

export default RootLayout;
