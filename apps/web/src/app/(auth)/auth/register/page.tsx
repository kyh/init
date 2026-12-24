import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "#/app/(auth)/_components/auth-form.tsx";
import { AuthHeader } from "#/app/(auth)/_components/auth-header.tsx";
import { safeNextPath } from "#/app/(auth)/_components/next-path.ts";
import { CLAUDE_SIGN_IN } from "@repo/service/auth/auth";

export const metadata: Metadata = {
  title: "Register",
};

const Page = ({ searchParams }: PageProps<"/auth/register">) => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
    <AuthHeader
      title="Create an account"
      description="Enter your email and we'll send you a code. No password needed."
    />
    <AuthForm
      claude={CLAUDE_SIGN_IN}
      nextPath={searchParams.then(({ nextPath }) => safeNextPath(nextPath))}
    />
    <p className="text-muted-foreground px-8 text-center text-sm">
      Already have an account?{" "}
      <Link href="/auth/login" className="text-foreground underline">
        Login
      </Link>
    </p>
  </div>
);

export default Page;
