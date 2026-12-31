"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/components/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import {
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Button } from "@repo/ui/components/button";
import { FieldGroup } from "@repo/ui/components/field";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useAppForm } from "#/lib/form.ts";
import { z } from "zod";

import {
  invalidateAccount,
  invalidateOrganizations,
  useOrganizations,
} from "#/app/(dashboard)/_components/use-account.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { orpc } from "#/orpc/browser.ts";

const useCreateOrganization = (onCreated: () => void) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation(
    orpc.organization.create.mutationOptions({
      networkMode: "always",
      onError: (error) => {
        toast.error(error.message);
      },
      onSuccess: async ({ organization }) => {
        await invalidateOrganizations(queryClient);
        onCreated();
        router.push(`/dashboard/${organization.slug}`);
        toast.success("Organization created successfully");
      },
    }),
  );
};

const useSetActiveOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (organizationId: string) =>
      await authClient.organization.setActive({ organizationId }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async () => {
      await invalidateAccount(queryClient);
    },
  });
};

/** The user menu's list of organizations to switch to. */
export const OrganizationMenu = ({ onCreate }: { onCreate: () => void }) => {
  const { slug } = useParams<{ slug: string | undefined }>();
  const organizations = useOrganizations().data?.organizations ?? [];
  const setActiveOrganization = useSetActiveOrganization();

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>Switch Organizations</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-75 max-w-56 overflow-y-auto">
        {organizations.map((org) => (
          <DropdownMenuLinkItem
            key={org.id}
            render={
              <Link
                href={`/dashboard/${org.slug}`}
                className="inline-flex w-full items-center font-normal"
                onClick={() => {
                  setActiveOrganization.mutate(org.id);
                }}
              />
            }
          >
            <Avatar className="size-4">
              <AvatarImage src={org.logo ?? undefined} />
              <AvatarFallback>{org.name.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <span className="ml-2">{org.name}</span>
            <CheckIcon
              className={cn("ml-auto size-4", slug === org.slug ? "opacity-100" : "opacity-0")}
            />
          </DropdownMenuLinkItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="flex w-full gap-2"
          onClick={() => {
            onCreate();
          }}
        >
          <PlusIcon className="size-4" />
          Create an Organization
        </DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
};

interface CreateOrganizationDialogProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export const CreateOrganizationDialog = ({ onOpenChange, open }: CreateOrganizationDialogProps) => {
  const createOrganization = useCreateOrganization(() => {
    onOpenChange(false);
  });

  const form = useAppForm({
    defaultValues: {
      name: "",
    },
    onSubmit: ({ value, formApi }) => {
      createOrganization.mutate(
        { name: value.name },
        {
          onSuccess: () => {
            formApi.reset({ name: "" });
          },
        },
      );
    },
    validators: {
      onSubmit: z.object({
        name: z
          .string()
          .min(2, "Organization name must be at least 2 characters")
          .max(50, "Organization name must be at most 50 characters"),
      }),
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Organization</DialogTitle>
          <DialogDescription>
            Create a new Organization to manage your projects and members.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.AppForm>
            <FieldGroup className="flex flex-col gap-4">
              <form.AppField
                name="name"
                validators={{
                  onBlur: z
                    .string()
                    .min(2, "Organization name must be at least 2 characters")
                    .max(50, "Organization name must be at most 50 characters"),
                }}
              >
                {(field) => <field.TextField label="Organization Name" />}
              </form.AppField>
              <div className="flex justify-end gap-2">
                <Button type="submit" loading={createOrganization.isPending}>
                  Create Organization
                </Button>
              </div>
            </FieldGroup>
          </form.AppForm>
        </form>
      </DialogContent>
    </Dialog>
  );
};
