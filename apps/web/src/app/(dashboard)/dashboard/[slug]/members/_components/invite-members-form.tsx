"use client";

import { useLayoutEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/dialog";
import { toast } from "@repo/ui/components/sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@repo/ui/components/tooltip";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";
import { z } from "zod";

import { useAppForm } from "#/lib/form.ts";
import { ROLES, roleSchema } from "@repo/permissions";
import { orpc } from "#/orpc/browser.ts";
import {
  invalidateOrganization,
  useOrganization,
} from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

const MAX_INVITES = 5;

const inviteMembersSchema = z.object({
  organizationInvitations: z.array(
    z.object({
      email: z.email("Invalid email address"),
      key: z.string(),
      role: roleSchema,
    }),
  ),
});

type InviteModel = z.infer<typeof inviteMembersSchema>["organizationInvitations"][number];

const createEmptyInviteModel = () => {
  const model: InviteModel = {
    email: "",
    key: crypto.randomUUID(),
    role: "member",
  };

  return model;
};

const useInviteMembers = (organizationId: string) => {
  const queryClient = useQueryClient();

  const { mutateAsync: invite } = useMutation(
    orpc.invitation.create.mutationOptions({ networkMode: "always" }),
  );

  return useMutation({
    mutationFn: async (data: z.infer<typeof inviteMembersSchema>) => {
      const results = await Promise.allSettled(
        data.organizationInvitations.map(
          async ({ email, role }) => await invite({ email, organizationId, role }),
        ),
      );

      const failed = results.find((result) => result.status === "rejected");

      if (failed) {
        throw failed.reason;
      }
    },
    networkMode: "always",
    onError: (error) => toast.error(error.message),
    onSettled: async () => {
      await invalidateOrganization(queryClient, organizationId);
    },
    onSuccess: () => {
      toast.success("Invitations sent successfully");
    },
  });
};

interface InviteMembersFormProps {
  onInviteSuccess?: () => void;
}

const InviteMembersForm = ({ onInviteSuccess }: InviteMembersFormProps) => {
  const { data: organizationData } = useOrganization();

  const { mutate: inviteMembers, isPending: isInvitingMembers } = useInviteMembers(
    organizationData.organization.id,
  );

  const form = useAppForm({
    defaultValues: {
      organizationInvitations: [createEmptyInviteModel()],
    },
    onSubmit: ({ value, formApi }) => {
      inviteMembers(value, {
        onSuccess: () => {
          formApi.reset({ organizationInvitations: [createEmptyInviteModel()] });
          onInviteSuccess?.();
        },
      });
    },
    validators: {
      onSubmit: inviteMembersSchema,
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="flex flex-col gap-4 sm:gap-2">
        <form.Field name="organizationInvitations" mode="array">
          {(arrayField) => (
            <>
              {arrayField.state.value.map((invite, index) => (
                <div key={invite.key} className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <form.AppField
                    name={`organizationInvitations[${index}].email`}
                    validators={{
                      onBlur: z.email("Invalid email address"),
                    }}
                  >
                    {(field) => (
                      <field.TextField
                        label="Email"
                        labelClassName={index === 0 ? undefined : "sr-only"}
                        className="w-full sm:w-7/12"
                        type="email"
                        required
                        placeholder="member@email.com"
                      />
                    )}
                  </form.AppField>
                  <form.AppField
                    name={`organizationInvitations[${index}].role`}
                    validators={{ onBlur: roleSchema }}
                  >
                    {(field) => (
                      <field.SelectField
                        label="Role"
                        labelClassName={index === 0 ? undefined : "sr-only"}
                        className="w-auto flex-1 sm:w-4/12 sm:flex-none"
                        options={ROLES.map((role) => ({ label: role, value: role }))}
                        itemClassName="text-sm capitalize"
                      />
                    )}
                  </form.AppField>
                  <div
                    className={cn(
                      "flex w-10 justify-end text-sm leading-snug",
                      index === 0 && "pt-[calc(1lh+--spacing(1))]",
                    )}
                  >
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={arrayField.state.value.length <= 1}
                            aria-label="Remove invite"
                            onClick={() => {
                              arrayField.removeValue(index);
                            }}
                          />
                        }
                      >
                        <XIcon />
                      </TooltipTrigger>
                      <TooltipContent>Remove invite</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              ))}
              {arrayField.state.value.length < MAX_INVITES && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    arrayField.pushValue(createEmptyInviteModel());
                  }}
                >
                  <PlusIcon data-icon="inline-start" />
                  <span>Add another one</span>
                </Button>
              )}
            </>
          )}
        </form.Field>
        <Button className="mt-5 w-full" type="submit" loading={isInvitingMembers}>
          Send Invites
        </Button>
      </div>
    </form>
  );
};

export const InviteMembersDialog = () => {
  const [isOpen, setIsOpen] = useState(false);

  useLayoutEffect(
    () => () => {
      setIsOpen(false);
    },
    [],
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <PlusIcon data-icon="inline-start" />
        <span>Invite Members</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite Members to your Organization</DialogTitle>
          <DialogDescription>
            Invite members to your organization by entering their email and role.
          </DialogDescription>
        </DialogHeader>
        <InviteMembersForm
          onInviteSuccess={() => {
            setIsOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
