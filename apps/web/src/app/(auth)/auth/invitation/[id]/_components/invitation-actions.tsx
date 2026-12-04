"use client";

import { useRouter } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";

import { authClient } from "#/lib/auth-client.ts";

interface InvitationActionsProps {
  invitationId: string;
  organizationSlug: string | null | undefined;
}

type InvitationResponse = "accept" | "decline";

const useRespondToInvitation = ({ invitationId, organizationSlug }: InvitationActionsProps) => {
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: async (response: InvitationResponse) =>
      response === "accept"
        ? await authClient.organization.acceptInvitation({
            fetchOptions: { throw: true },
            invitationId,
          })
        : await authClient.organization.rejectInvitation({
            fetchOptions: { throw: true },
            invitationId,
          }),
    onError: (error) => {
      toast.error(error.message);
    },
    onSuccess: (_data, response) => {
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
