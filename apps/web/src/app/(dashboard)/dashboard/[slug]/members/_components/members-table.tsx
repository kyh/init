"use client";

import { useMemo } from "react";
import { alertDialog } from "@repo/ui/components/alert-dialog";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import {
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Skeleton } from "@repo/ui/components/skeleton";
import {
  AutoTable,
  autoTableFeatures,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTable } from "@tanstack/react-table";

import type { RouterOutputs } from "@repo/contract";
import type { AutoTableFeatures } from "@repo/ui/components/table";
import type { ColumnDef } from "@tanstack/react-table";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { formatDate } from "#/lib/format.ts";
import { hasPermission, ROLES, roleSchema } from "@repo/permissions";
import { TableRowActions } from "#/app/(dashboard)/dashboard/[slug]/_components/table-row-actions.tsx";
import {
  invalidateOrganization,
  useOrganization,
} from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

type MemberWithUser = RouterOutputs["organization"]["get"]["members"][number];

const getDisplayName = (member: MemberWithUser) =>
  member.user?.name ?? member.user?.email ?? "Unknown";

const useUpdateMemberRole = (organizationId: string, memberId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newRole: string) =>
      await authClient.organization.updateMemberRole({
        memberId,
        organizationId,
        role: roleSchema.parse(newRole),
      }),
    networkMode: "always",
    onError: (error) => toast.error(authFailureOf(error).message),
    onSuccess: async () => {
      toast.success("Member role updated successfully");

      await invalidateOrganization(queryClient, organizationId);
    },
  });
};

const useRemoveMember = (organizationId: string, memberId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () =>
      await authClient.organization.removeMember({
        memberIdOrEmail: memberId,
        organizationId,
      }),
    networkMode: "always",
    onError: (error) => toast.error(authFailureOf(error).message),
    onSuccess: async () => {
      toast.success("Member removed successfully");

      await invalidateOrganization(queryClient, organizationId);
    },
  });
};

const ActionsDropdown = ({
  organizationId,
  member,
  userId,
  canManageMembers,
}: {
  organizationId: string;
  member: MemberWithUser;
  userId: string;
  canManageMembers: boolean;
}) => {
  const isMemberSelf = member.userId === userId;
  const isMemberOwner = hasPermission(member.role, { organization: ["delete"] });
  const displayName = getDisplayName(member);

  const { mutateAsync: updateMemberRole } = useUpdateMemberRole(organizationId, member.id);

  const handleChangeRole = (newRole: string) => {
    alertDialog.confirm({
      confirmLabel: "Change",
      description: `You are about to change ${displayName}'s role to ${newRole}. This may affect their permissions.`,
      onConfirm: async () => {
        await updateMemberRole(newRole);
      },
      title: `Change ${displayName}'s role?`,
    });
  };

  const { mutateAsync: removeMember } = useRemoveMember(organizationId, member.id);

  const handleRemoveFromOrganization = () => {
    alertDialog.confirm({
      confirmLabel: "Remove",
      description: `You are about to remove ${displayName} from the organization. They will lose access to this organization.`,
      onConfirm: async () => {
        await removeMember();
      },
      title: `Remove ${displayName} from the organization?`,
    });
  };

  if (!canManageMembers) {
    return null;
  }

  const actions = [
    !isMemberSelf && (
      <DropdownMenuSub key="change-role">
        <DropdownMenuSubTrigger>Change Role</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup value={member.role} onValueChange={handleChangeRole}>
            {ROLES.map((role) => (
              <DropdownMenuRadioItem key={role} value={role} className="capitalize">
                {role}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    ),
    !isMemberOwner && (
      <DropdownMenuItem key="remove-member" onClick={handleRemoveFromOrganization}>
        Remove from Organization
      </DropdownMenuItem>
    ),
  ].filter((action) => action !== false);

  if (actions.length === 0) {
    return null;
  }

  return <TableRowActions>{actions}</TableRowActions>;
};

const createColumns = (organizationId: string, userId: string, canManageMembers: boolean) => {
  const columns: ColumnDef<AutoTableFeatures, MemberWithUser>[] = [
    {
      cell: ({ row }) => {
        const member = row.original;
        const displayName = getDisplayName(member);
        const isSelf = member.userId === userId;

        return (
          <span className="flex items-center gap-4 text-left">
            <Avatar className="size-9">
              <AvatarFallback className="animate-in fade-in uppercase">
                {displayName.slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <span className="font-medium">{displayName}</span>
            {isSelf && <Badge variant="outline">You</Badge>}
          </span>
        );
      },
      header: "Name",
    },
    {
      cell: ({ row }) => {
        const member = row.original;

        return member.user?.email;
      },
      header: "Email",
    },
    {
      cell: ({ row }) => <Badge className="capitalize">{row.original.role}</Badge>,
      header: "Role",
    },
    {
      cell: ({ row }) => formatDate(row.original.createdAt),
      header: "Joined at",
    },
    {
      cell: ({ row }) => (
        <ActionsDropdown
          organizationId={organizationId}
          member={row.original}
          userId={userId}
          canManageMembers={canManageMembers}
        />
      ),
      header: "",
      id: "actions",
    },
  ];

  return columns;
};

const SKELETON_COLUMNS = ["Email", "Role", "Joined at"];

export const MembersTableSkeleton = () => (
  <div className="rounded-md border">
    <Table>
      <TableHeader>
        <TableRow>
          {["Name", ...SKELETON_COLUMNS].map((column) => (
            <TableHead key={column}>
              <Skeleton className="h-4 w-12" />
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>
            <div className="flex items-center gap-4">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="h-5 w-24" />
            </div>
          </TableCell>
          {SKELETON_COLUMNS.map((column) => (
            <TableCell key={column}>
              <Skeleton className="h-5 w-16" />
            </TableCell>
          ))}
        </TableRow>
      </TableBody>
    </Table>
  </div>
);

export const MembersTable = () => {
  const { data: organizationData } = useOrganization();
  const organizationId = organizationData.organization.id;
  const { userId } = organizationData.currentUserMember;

  const canManageMembers = hasPermission(organizationData.currentUserMember.role, {
    member: ["update", "delete"],
  });

  const columns = useMemo(
    () => createColumns(organizationId, userId, canManageMembers),
    [organizationId, userId, canManageMembers],
  );

  const table = useTable({
    columns,
    data: organizationData.members,
    features: autoTableFeatures,
  });

  return (
    <div className="rounded-md border">
      <AutoTable table={table} />
    </div>
  );
};
