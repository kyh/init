import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { COMMAND_DEVICE_PATH } from "@repo/contract/command/command-sign-in";
import { Skeleton } from "@repo/ui/components/skeleton";
import { z } from "zod";

import { AuthHeader } from "#/app/(auth)/_components/auth-header.tsx";
import { getSession } from "#/lib/auth-server.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { DeviceForm, DeviceFormSkeleton } from "./_components/device-form.tsx";

export const metadata: Metadata = {
  title: "Sign in the command",
};

const querySchema = z.object({ user_code: z.string().optional().catch(undefined) });

const Device = async ({ searchParams }: Pick<PageProps<"/auth/device">, "searchParams">) => {
  const [{ user_code: code }, session] = await Promise.all([
    searchParams.then((params) => querySchema.parse(params)),
    getSession(),
  ]);

  if (!session) {
    const back =
      code === undefined
        ? COMMAND_DEVICE_PATH
        : `${COMMAND_DEVICE_PATH}?${new URLSearchParams({ user_code: code }).toString()}`;

    redirect(`/auth/login?${new URLSearchParams({ nextPath: back }).toString()}`);
  }

  return (
    <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
      <AuthHeader
        title={`Sign in the ${siteConfig.name} command?`}
        description={`You are signed in as ${session.user.email}.`}
      />
      <DeviceForm code={code ?? ""} />
    </div>
  );
};

const DeviceSkeleton = () => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
    <div className="flex flex-col items-center gap-1 text-center">
      <h1 className="text-xl font-medium text-balance">Sign in the {siteConfig.name} command?</h1>
      <Skeleton className="h-5 w-64" />
    </div>
    <DeviceFormSkeleton />
  </div>
);

const Page = ({ searchParams }: PageProps<"/auth/device">) => (
  <Suspense fallback={<DeviceSkeleton />}>
    <Device searchParams={searchParams} />
  </Suspense>
);

export default Page;
