"use client";

import Link from "next/link";
import { buttonVariants } from "@repo/ui/components/button";
import { cn } from "cn";

import { authClient } from "#/lib/auth-client.ts";

const buttonClassName = cn(
  buttonVariants({ size: "sm", variant: "secondary" }),
  "ml-2 w-24 md:ml-4 rounded-full px-5",
);

export const AuthButton = () => {
  const { data, isPending } = authClient.useSession();

  if (isPending) {
    return <span className={cn(buttonClassName, "pointer-events-none animate-pulse")} />;
  }

  return data ? (
    <Link className={buttonClassName} href="/dashboard">
      Dashboard
    </Link>
  ) : (
    <Link className={buttonClassName} href="/auth/login">
      Login
    </Link>
  );
};
