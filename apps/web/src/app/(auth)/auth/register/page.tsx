import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import { AuthForm } from "#/app/(auth)/_components/auth-form.tsx";
import { AuthFormSkeleton } from "#/app/(auth)/_components/auth-form-skeleton.tsx";
import { safeNextPath } from "#/app/(auth)/_components/next-path.ts";
import { CLAUDE_SIGN_IN } from "@repo/service/auth/auth";

export const metadata: Metadata = {
  title: "Register",
};

const RegisterForm = async ({
  searchParams,
}: Pick<PageProps<"/auth/register">, "searchParams">) => {
  const { nextPath } = await searchParams;

  return <AuthForm claude={CLAUDE_SIGN_IN} nextPath={safeNextPath(nextPath)} />;
};

const Page = ({ searchParams }: PageProps<"/auth/register">) => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
    <div className="flex flex-col text-center">
      <h1 className="text-lg font-light">Create an account</h1>
      <p className="text-muted-foreground text-sm">
        New accounts are currently{" "}
        <Link className="underline" href="https://x.com/kaiyuhsu" target="_blank">
          invite only
        </Link>
        .
      </p>
    </div>
    <Suspense fallback={<AuthFormSkeleton />}>
      <RegisterForm searchParams={searchParams} />
    </Suspense>
    <p className="text-muted-foreground px-8 text-center text-sm">
      Already have an account?{" "}
      <Link href="/auth/login" className="underline">
        Login
      </Link>
    </p>
  </div>
);

export default Page;
