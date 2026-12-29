"use client";

import { useRouter } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { invalidateOrganizations } from "#/app/(dashboard)/_components/use-account.ts";
import { orpc } from "#/orpc/browser.ts";

interface InvitationActionsProps {
  invitationId: string;
  organizationSlug: string;
}

const onError = (error: { message: string }) => {
  toast.error(error.message);
};

const useRespondToInvitation = ({ invitationId, organizationSlug }: InvitationActionsProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  const accept = useMutation(
    orpc.invitation.accept.mutationOptions({
      networkMode: "always",
      onError,
      onSuccess: async () => {
        toast.success("Invitation accepted");
        router.replace(`/dashboard/${organizationSlug}`);
        await invalidateOrganizations(queryClient);
      },
    }),
  );

  const decline = useMutation(
    orpc.invitation.decline.mutationOptions({
      networkMode: "always",
      onError,
      onSuccess: () => {
        toast.success("Invitation declined");
        router.replace("/dashboard");
      },
    }),
  );

  return {
    accept: () => {
      accept.mutate({ invitationId });
    },
    accepting: accept.isPending || accept.isSuccess,
    decline: () => {
      decline.mutate({ invitationId });
    },
    declining: decline.isPending || decline.isSuccess,
  };
};

export const InvitationActions = (props: InvitationActionsProps) => {
  const { accept, accepting, decline, declining } = useRespondToInvitation(props);
  const answered = accepting || declining;

  return (
    <div className="grid gap-2">
      <Button onClick={accept} loading={accepting} disabled={answered}>
        Accept invitation
      </Button>
      <Button variant="outline" onClick={decline} loading={declining} disabled={answered}>
        Decline
      </Button>
    </div>
  );
};
