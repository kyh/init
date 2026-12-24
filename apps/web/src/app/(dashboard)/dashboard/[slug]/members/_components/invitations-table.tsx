"use client";

import { useMemo } from "react";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Badge } from "@repo/ui/components/badge";
import { DropdownMenuItem } from "@repo/ui/components/dropdown-menu";
import { AutoTable, autoTableFeatures } from "@repo/ui/components/table";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTable } from "@tanstack/react-table";

import type { RouterOutputs } from "@repo/contract";
import type { AutoTableFeatures } from "@repo/ui/components/table";
import type { ColumnDef } from "@tanstack/react-table";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { formatDate } from "#/lib/format.ts";
import { hasPermission } from "@repo/permissions";
import { TableRowActions } from "#/app/(dashboard)/dashboard/[slug]/_components/table-row-actions.tsx";
import {
  invalidateOrganization,
  useOrganization,
} from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

type Invitation = RouterOutputs["organization"]["get"]["invitations"][number];

const useCancelInvitation = (organizationId: string, invitationId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () =>
      await authClient.organization.cancelInvitation({
        invitationId,
      }),
    networkMode: "always",
    onError: (error) => toast.error(authFailureOf(error).message),
    onSuccess: async () => {
      toast.success("Invitation cancelled successfully");

      await invalidateOrganization(queryClient, organizationId);
    },
  });
};

const ActionsDropdown = ({
  organizationId,
  invitation,
  canManageInvitations,
}: {
  organizationId: string;
  invitation: Invitation;
  canManageInvitations: boolean;
}) => {
  const { mutateAsync: cancelInvitation } = useCancelInvitation(organizationId, invitation.id);

  const handleRemoveInvitation = () => {
    alertDialog.confirm({
      confirmLabel: "Remove",
      description: `You are about to remove ${invitation.email}'s invite. This will revoke their access to the organization.`,
      onConfirm: async () => {
        await cancelInvitation();
      },
      title: `Remove ${invitation.email}'s invite?`,
    });
  };

  if (!canManageInvitations) {
    return null;
  }

  return (
    <TableRowActions>
      <DropdownMenuItem onClick={handleRemoveInvitation}>Remove Invitation</DropdownMenuItem>
    </TableRowActions>
  );
};

const createColumns = (organizationId: string, canManageInvitations: boolean) => {
  const columns: ColumnDef<AutoTableFeatures, Invitation>[] = [
    {
      cell: ({ row }) => row.original.email,
      header: "Email",
    },
    {
      cell: ({ row }) => <Badge className="capitalize">{row.original.role ?? "member"}</Badge>,
      header: "Role",
    },
    {
      cell: ({ row }) => formatDate(row.original.expiresAt),
      header: "Expires at",
    },
    {
      cell: ({ row }) => (
        <ActionsDropdown
          organizationId={organizationId}
          invitation={row.original}
          canManageInvitations={canManageInvitations}
        />
      ),
      header: "",
      id: "actions",
    },
  ];

  return columns;
};

export const InvitationsTable = () => {
  const { data: organizationData } = useOrganization();
  const organizationId = organizationData.organization.id;

  const canManageInvitations = hasPermission(organizationData.currentUserMember.role, {
    invitation: ["cancel"],
  });

  const columns = useMemo(
    () => createColumns(organizationId, canManageInvitations),
    [organizationId, canManageInvitations],
  );

  const table = useTable({
    columns,
    data: organizationData.invitations,
    features: autoTableFeatures,
  });

  return (
    <div className="rounded-md border">
      <AutoTable table={table} />
    </div>
  );
};
