"use client";

import { useRouter } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateOrganizations } from "#/app/(dashboard)/_components/use-account.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";

interface InvitationActionsProps {
  invitationId: string;
  organizationSlug: string | null | undefined;
}

type InvitationResponse = "accept" | "decline";

const useRespondToInvitation = ({ invitationId, organizationSlug }: InvitationActionsProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (response: InvitationResponse) =>
      response === "accept"
        ? await authClient.organization.acceptInvitation({
            invitationId,
          })
        : await authClient.organization.rejectInvitation({
            invitationId,
          }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async (_data, response) => {
      if (response === "decline") {
        toast.success("Invitation declined");
        router.replace("/dashboard");

        return;
      }

      toast.success("Invitation accepted");
      router.replace(
        organizationSlug === null || organizationSlug === undefined
          ? "/dashboard"
          : `/dashboard/${organizationSlug}`,
      );
      await invalidateOrganizations(queryClient);
    },
  });

  return {
    pending: mutation.isPending || mutation.isSuccess ? mutation.variables : undefined,
    respond: mutation.mutate,
  };
};

export const InvitationActions = (props: InvitationActionsProps) => {
  const { respond, pending } = useRespondToInvitation(props);

  return (
    <div className="grid gap-2">
      <Button
        onClick={() => {
          respond("accept");
        }}
        loading={pending === "accept"}
        disabled={pending !== undefined}
      >
        Accept invitation
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          respond("decline");
        }}
        loading={pending === "decline"}
        disabled={pending !== undefined}
      >
        Decline
      </Button>
    </div>
  );
};
