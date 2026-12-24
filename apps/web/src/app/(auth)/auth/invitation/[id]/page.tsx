import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@repo/service/auth/auth";
import { Skeleton } from "@repo/ui/components/skeleton";
import { AuthHeader } from "#/app/(auth)/_components/auth-header.tsx";
import { getSession } from "#/lib/auth-server.ts";

import { InvitationActions } from "./_components/invitation-actions.tsx";

export const metadata: Metadata = {
  title: "Invitation",
};

const Invitation = async ({ params }: Pick<PageProps<"/auth/invitation/[id]">, "params">) => {
  const [{ id }, session] = await Promise.all([params, getSession()]);

  if (!session) {
    redirect(`/auth/login?nextPath=/auth/invitation/${id}`);
  }

  const invitation = await getAuth()
    .api.getInvitation({ headers: await headers(), query: { id } })
    .catch(() => null);

  if (!invitation || invitation.status !== "pending") {
    return (
      <div className="mx-auto flex w-full flex-col justify-center sm:w-[350px]">
        <AuthHeader
          title="Invitation not found"
          description={`This invitation is invalid, expired, or was sent to a different email address. You are signed in as ${session.user.email}.`}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
      <AuthHeader
        title={`Join ${invitation.organizationName}`}
        description={`${invitation.inviterEmail} invited you to join as ${invitation.role}.`}
      />
      <InvitationActions
        invitationId={invitation.id}
        organizationSlug={invitation.organizationSlug}
      />
    </div>
  );
};

const InvitationSkeleton = () => (
  <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
    <div className="flex flex-col items-center gap-1">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-5 w-64" />
    </div>
    <div className="grid gap-2">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  </div>
);

const Page = ({ params }: PageProps<"/auth/invitation/[id]">) => (
  <Suspense fallback={<InvitationSkeleton />}>
    <Invitation params={params} />
  </Suspense>
);

export default Page;
