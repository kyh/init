import type { Metadata } from "next";

import { AuthForm } from "#/app/(auth)/_components/auth-form.tsx";
import { AuthHeader } from "#/app/(auth)/_components/auth-header.tsx";
import { AuthSwitch } from "#/app/(auth)/_components/auth-switch.tsx";
import { safeNextPath } from "#/app/(auth)/_components/next-path.ts";
import { CHATGPT_SIGN_IN, CLAUDE_SIGN_IN } from "@repo/service/auth/auth";

export const metadata: Metadata = {
  title: "Login",
};

const Page = ({ searchParams }: PageProps<"/auth/login">) => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-87.5">
    <AuthHeader title="Welcome back" />
    <AuthForm
      chatgpt={CHATGPT_SIGN_IN}
      claude={CLAUDE_SIGN_IN}
      nextPath={searchParams.then(({ nextPath }) => safeNextPath(nextPath))}
    />
    <p className="text-muted-foreground px-8 text-center text-sm">
      Don&apos;t have an account? <AuthSwitch to="/auth/register">Register</AuthSwitch>
    </p>
  </div>
);

export default Page;
