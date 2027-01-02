"use client";

import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";
import { useDocsLayout } from "fumadocs-ui/layouts/docs";
import { SearchTrigger } from "fumadocs-ui/layouts/shared/slots/search-trigger";
import { ThemeSwitch } from "fumadocs-ui/layouts/shared/slots/theme-switch";
import { PanelLeftIcon } from "lucide-react";

import { siteConfig } from "#/lib/site-config.ts";

/** The home page's header row, over the docs' columns. It stays in view on a phone, where it holds the menu. */
export const DocsHeader = () => {
  const { slots } = useDocsLayout();
  const SidebarTrigger = slots.sidebar.trigger;

  return (
    <header
      className="bg-background z-30 flex items-center justify-between border-b px-4 [grid-area:header] max-md:sticky max-md:top-0 max-md:h-14 md:p-8"
      id="nd-subnav"
    >
      <Link aria-label={siteConfig.name} className="text-secondary-foreground -ml-2" href="/">
        <Logo className="size-10" />
      </Link>
      <nav className="text-muted-foreground flex items-center text-sm">
        <Link
          className="hover:text-secondary-foreground px-2 py-2 transition md:px-4"
          href="https://github.com/kyh/init"
          target="_blank"
        >
          GitHub
        </Link>
        <ThemeSwitch className="max-md:mx-2" />
        <SearchTrigger className="md:hidden" hideIfDisabled />
        <SidebarTrigger
          aria-label="Open the menu"
          className="hover:text-secondary-foreground p-2 transition md:hidden"
        >
          <PanelLeftIcon className="size-4.5" />
        </SidebarTrigger>
      </nav>
    </header>
  );
};

/** The header has the logo, so the sidebar needs no title. */
export const NoTitle = () => null;
