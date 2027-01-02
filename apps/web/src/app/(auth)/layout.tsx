import type { Metadata } from "next";
import Link from "next/link";
import { Dither } from "@repo/ui/components/dither";
import { Logo } from "@repo/ui/components/logo";

import { siteConfig } from "#/lib/site-config.ts";

export const metadata: Metadata = {
  description: "Sign in or create an account.",
  robots: {
    index: false,
  },
  title: "Authentication",
};

const Layout = (props: LayoutProps<"/">) => (
  <div className="relative container grid min-h-dvh flex-col items-center justify-center px-6 lg:max-w-none lg:grid-cols-2 lg:px-0">
    <div className="bg-muted relative hidden h-full flex-col px-8 py-4 text-white md:py-10 lg:flex dark:border-r">
      <div className="absolute inset-0 bg-neutral-900" />
      <div className="absolute inset-x-0 top-0 h-3/4">
        <Dither align="center" />
      </div>
      <Link aria-label={siteConfig.name} className="relative z-20 flex items-center" href="/">
        <Logo />
      </Link>
      <div className="relative z-20 mt-auto">
        <blockquote className="space-y-2">
          <p className="text-base">
            &ldquo;Aenean consectetur a enim ac posuere. Pellentesque vehicula semper blandit.
            Aliquam maximus ligula quis risus porta, sit amet pulvinar mi elementum. Lorem ipsum
            dolor sit amet, consectetur adipiscing elit.&rdquo;
          </p>
          <footer className="text-sm text-neutral-400">Lorem Ipsum</footer>
        </blockquote>
      </div>
    </div>
    <main className="lg:p-8">{props.children}</main>
  </div>
);

export default Layout;
