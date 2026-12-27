import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "@repo/service/auth/auth";
import { Skeleton } from "@repo/ui/components/skeleton";
import { z } from "zod";

import { AuthHeader } from "#/app/(auth)/_components/auth-header.tsx";
import { searchOf } from "#/app/(auth)/_components/search-of.ts";
import { getSession } from "#/lib/auth-server.ts";
import { siteConfig } from "#/lib/site-config.ts";

import { ConsentForm, ConsentFormSkeleton } from "./_components/consent-form.tsx";

export const metadata: Metadata = {
  title: "Connect an app",
};

const requestSchema = z.object({ client_id: z.string().min(1), redirect_uri: z.url() });

const isLoopback = (host: string) => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/u.test(host);

const Consent = async ({ searchParams }: Pick<PageProps<"/auth/consent">, "searchParams">) => {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  const request = requestSchema.safeParse(params);

  if (!request.success) {
    notFound();
  }

  if (!session) {
    redirect(`/auth/login?${searchOf(params)}`);
  }

  const client = await getAuth().api.getOAuthClientPublic({
    headers: await headers(),
    query: { client_id: request.data.client_id },
  });

  const name = client.client_name ?? "An app";
  const redirectHost = new URL(request.data.redirect_uri).host;

  return (
    <>
      <AuthHeader
        title={`Let ${name} use your ${siteConfig.name} account?`}
        description={`You are signed in as ${session.user.email}.`}
      />
      <div className="space-y-3 text-sm text-pretty">
        <p>
          It will be able to read, change and delete anything you can, in every organization you
          belong to.
        </p>
        <p className="text-muted-foreground">
          {isLoopback(redirectHost) ? (
            "If you allow it, you go back to an app on this computer. "
          ) : (
            <>
              If you allow it, you are sent to{" "}
              <span className="text-foreground font-medium wrap-anywhere">{redirectHost}</span>.
              Check that you recognize it.{" "}
            </>
          )}
          You can disconnect it at any time on your profile page.
        </p>
        <p className="font-medium">
          {siteConfig.name} has not verified this app, and any app can use this name. Allow it only
          if you started this just now.
        </p>
      </div>
      <ConsentForm />
    </>
  );
};

const ConsentSkeleton = () => (
  <>
    <div className="flex flex-col items-center gap-1 text-center">
      <h1 className="text-xl font-medium text-balance">
        Let an app use your {siteConfig.name} account?
      </h1>
      <Skeleton className="h-5 w-64" />
    </div>
    <Skeleton className="h-44 w-full" />
    <ConsentFormSkeleton />
  </>
);

const Page = ({ searchParams }: PageProps<"/auth/consent">) => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 px-4 sm:w-[350px] sm:px-0">
    <Suspense fallback={<ConsentSkeleton />}>
      <Consent searchParams={searchParams} />
    </Suspense>
  </div>
);

export default Page;
