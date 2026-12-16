import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import { AuthForm } from "#/app/(auth)/_components/auth-form.tsx";
import { AuthFormSkeleton } from "#/app/(auth)/_components/auth-form-skeleton.tsx";
import { safeNextPath } from "#/app/(auth)/_components/next-path.ts";
import { CLAUDE_SIGN_IN } from "@repo/service/auth/auth";

export const metadata: Metadata = {
  title: "Login",
};

const LoginForm = async ({ searchParams }: Pick<PageProps<"/auth/login">, "searchParams">) => {
  const { nextPath } = await searchParams;

  return <AuthForm claude={CLAUDE_SIGN_IN} nextPath={safeNextPath(nextPath)} />;
};

const Page = ({ searchParams }: PageProps<"/auth/login">) => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
    <div className="flex flex-col text-center">
      <h1 className="text-lg font-light">Welcome back</h1>
    </div>
    <Suspense fallback={<AuthFormSkeleton />}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
    <p className="text-muted-foreground px-8 text-center text-sm">
      Don&apos;t have an account?{" "}
      <Link href="/auth/register" className="underline">
        Register
      </Link>
    </p>
  </div>
);

export default Page;
