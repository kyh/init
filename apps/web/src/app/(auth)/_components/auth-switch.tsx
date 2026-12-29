"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

interface AuthSwitchProps {
  children: React.ReactNode;
  to: "/auth/login" | "/auth/register";
}

const CLASS_NAME = "text-foreground underline";

const LinkWithSearch = ({ children, to }: AuthSwitchProps) => (
  <Link href={`${to}?${useSearchParams().toString()}`} className={CLASS_NAME}>
    {children}
  </Link>
);

/** A link between login and register that keeps the query: where to go once signed in, or the app that asked. */
export const AuthSwitch = ({ children, to }: AuthSwitchProps) => (
  <Suspense
    fallback={
      <Link href={to} className={CLASS_NAME}>
        {children}
      </Link>
    }
  >
    <LinkWithSearch to={to}>{children}</LinkWithSearch>
  </Suspense>
);
