import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";

import { siteConfig } from "#/lib/site-config.ts";
import { AuthButton } from "./auth-button.tsx";

export const Header = () => (
  <div className="mx-auto w-full justify-center">
    <div className="border-t-0 border-border mx-auto flex w-full max-w-7xl items-center justify-between border px-8 py-4 md:p-8">
      <div className="text-secondary-foreground flex items-center justify-between">
        <Link aria-label={siteConfig.name} className="-ml-2" href="/">
          <Logo className="size-10" />
        </Link>
      </div>
      <nav className="ml-auto flex items-center text-sm">
        {
          // if: docs
        }
        <Link
          className="text-muted-foreground hover:text-secondary-foreground px-1.5 py-2 sm:px-4 transition"
          href="/docs"
        >
          Docs
        </Link>
        {
          // end: docs
        }
        <Link
          className="text-muted-foreground hover:text-secondary-foreground px-1.5 py-2 sm:px-4 transition"
          href="https://github.com/kyh/init"
          target="_blank"
        >
          GitHub
        </Link>
        <AuthButton />
      </nav>
    </div>
  </div>
);
