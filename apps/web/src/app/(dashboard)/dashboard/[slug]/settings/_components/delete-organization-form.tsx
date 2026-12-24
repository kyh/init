"use client";

import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/ui/components/alert-dialog";
import { Button } from "@repo/ui/components/button";
import { FieldGroup } from "@repo/ui/components/field";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import type { RouterOutputs } from "@repo/contract";
import { invalidateOrganizations } from "#/app/(dashboard)/_components/use-account.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { useAppForm } from "#/lib/form.ts";
import { hasPermission } from "@repo/permissions";
import {
  retireSlug,
  useOrganization,
} from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

type Organization = RouterOutputs["organization"]["get"]["organization"];

const useDeleteOrganization = ({ id, slug }: Organization) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () =>
      await authClient.organization.delete({
        organizationId: id,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async () => {
      toast.success("Organization successfully deleted");
      await retireSlug(queryClient, slug);
      router.replace("/dashboard");
      await invalidateOrganizations(queryClient);
    },
  });
};

const useLeaveOrganization = ({ id, slug }: Organization) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () =>
      await authClient.organization.leave({
        organizationId: id,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async () => {
      toast.success("Organization successfully left");
      await retireSlug(queryClient, slug);
      router.replace("/dashboard");
      await invalidateOrganizations(queryClient);
    },
  });
};

interface DeleteProps {
  organization: Organization;
}

const Delete = ({ organization }: DeleteProps) => {
  const { mutate: deleteOrganization, isPending } = useDeleteOrganization(organization);

  const form = useAppForm({
    defaultValues: {
      name: "",
    },
    onSubmit: () => {
      deleteOrganization();
    },
    validators: {
      onSubmit: z.object({
        name: z.string().refine((value) => value === organization.name, {
          error: "Name does not match",
        }),
      }),
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="font-medium">Delete Organization</span>
        <p className="text-muted-foreground text-sm">
          You are about to delete the organization {organization.name}. This action cannot be
          undone.
        </p>
      </div>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>
          Delete Organization
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deleting organization</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to delete the organization {organization.name}. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <div className="flex flex-col gap-2">
              <div className="mb-4 flex flex-col gap-2 border-2 border-red-500 p-4 text-sm text-red-500">
                <div>
                  You are deleting the organization {organization.name}. This action cannot be
                  undone.
                </div>
                <div className="text-sm">Are you sure you want to continue?</div>
              </div>
              <FieldGroup className="gap-2">
                <form.AppField
                  name="name"
                  validators={{
                    onChange: z.string().refine((value) => value === organization.name, {
                      error: "Name does not match",
                    }),
                  }}
                >
                  {(field) => (
                    <field.TextField
                      label="Organization Name"
                      description="Type the name of the organization to confirm"
                      required
                      type="text"
                      autoComplete="off"
                    />
                  )}
                </form.AppField>
              </FieldGroup>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Button type="submit" variant="destructive" loading={isPending}>
                Delete Organization
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

interface LeaveProps {
  organization: Organization;
}

const Leave = ({ organization }: LeaveProps) => {
  const { mutate: leaveOrganization, isPending } = useLeaveOrganization(organization);

  const form = useAppForm({
    defaultValues: {
      confirmation: "",
    },
    onSubmit: () => {
      leaveOrganization();
    },
    validators: {
      onSubmit: z.object({
        confirmation: z.string().refine((value) => value === "LEAVE", {
          error: "Confirmation required to leave organization",
        }),
      }),
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Click the button below to leave the organization. Remember, you will no longer have access
        to it and will need to be re-invited to join
      </p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button type="button" variant="destructive" />}>
          Leave Organization
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leaving Organization</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to leave this organization. You will no longer have access to it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <FieldGroup className="gap-4">
              <form.AppField
                name="confirmation"
                validators={{
                  onChange: z.string().refine((value) => value === "LEAVE", {
                    error: "Confirmation required to leave organization",
                  }),
                }}
              >
                {(field) => (
                  <field.TextField
                    label="Please type LEAVE to confirm leaving the organization."
                    description="By leaving the organization, you will no longer have access to it."
                    type="text"
                    autoComplete="off"
                    pattern="LEAVE"
                    required
                  />
                )}
              </form.AppField>
            </FieldGroup>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Button type="submit" loading={isPending} variant="destructive">
                Leave Organization
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

interface DeleteOrganizationFormProps {
  slug: string;
}

export const DeleteOrganizationForm = ({ slug }: DeleteOrganizationFormProps) => {
  const { data: organizationData } = useOrganization(slug);

  const canDeleteOrganization = hasPermission(organizationData.currentUserMember.role, {
    organization: ["delete"],
  });

  if (organizationData.organizationMetadata.personal === true) {
    return null;
  }

  if (canDeleteOrganization) {
    return (
      <Delete key={organizationData.organization.id} organization={organizationData.organization} />
    );
  }

  return (
    <Leave key={organizationData.organization.id} organization={organizationData.organization} />
  );
};
