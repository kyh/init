"use client";

import { useRouter } from "next/navigation";
import { slugify } from "@repo/permissions/slug";
import { Button } from "@repo/ui/components/button";
import { FieldGroup } from "@repo/ui/components/field";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { invalidateOrganizations } from "#/app/(dashboard)/_components/use-account.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { TextFieldSkeleton } from "#/components/form/text-field-skeleton.tsx";
import { useAppForm } from "#/lib/form.ts";
import {
  invalidateOrganization,
  moveOrganization,
  renameOrganization,
  useOrganization,
} from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

const updateOrganizationSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .refine((value) => slugify(value).length > 0, "Slug must contain a letter or number"),
});

type OrganizationValues = z.infer<typeof updateOrganizationSchema>;

interface UpdateOrganizationOptions {
  onSaved: (values?: OrganizationValues) => void;
  organizationId: string;
  slug: string;
}

const useUpdateOrganization = ({ onSaved, organizationId, slug }: UpdateOrganizationOptions) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: OrganizationValues) =>
      await authClient.organization.update({
        data: {
          name: data.name,
          slug: slugify(data.slug),
        },
        organizationId,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async (updatedOrganization) => {
      toast.success("Organization successfully updated");

      if (updatedOrganization.slug === slug) {
        renameOrganization(queryClient, slug, updatedOrganization.name);
        onSaved({ name: updatedOrganization.name, slug });
        await Promise.all([
          invalidateOrganization(queryClient, slug),
          invalidateOrganizations(queryClient),
        ]);

        return;
      }

      const needsRefresh = await moveOrganization(queryClient, {
        from: slug,
        name: updatedOrganization.name,
        to: updatedOrganization.slug,
      });

      if (needsRefresh) {
        router.refresh();
      }

      onSaved();
      router.replace(`/dashboard/${updatedOrganization.slug}/settings`);
      await invalidateOrganizations(queryClient);
    },
  });
};

const NAME_LABEL = "Organization Name";
const SLUG_LABEL = "Organization URL";

export const UpdateOrganizationFormSkeleton = () => (
  <div>
    <div className="flex flex-col gap-8">
      <TextFieldSkeleton label={NAME_LABEL} />
      <TextFieldSkeleton label={SLUG_LABEL} />
    </div>
    <div className="mt-8 flex justify-end">
      <Skeleton className="h-9 w-40" />
    </div>
  </div>
);

interface UpdateOrganizationFormProps {
  slug: string;
}

export const UpdateOrganizationForm = ({ slug }: UpdateOrganizationFormProps) => {
  const { data: organizationData } = useOrganization(slug);

  const form = useAppForm({
    defaultValues: {
      name: organizationData.organization.name,
      slug: organizationData.organization.slug,
    },
    onSubmit: ({ value }) => {
      updateOrganization(value);
    },
    validators: {
      onSubmit: updateOrganizationSchema,
    },
  });

  const { mutate: updateOrganization, isPending } = useUpdateOrganization({
    onSaved: (values) => {
      form.reset(values);
    },
    organizationId: organizationData.organization.id,
    slug,
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-8">
        <form.AppField
          name="name"
          validators={{
            onBlur: z.string().min(1, "Name is required"),
          }}
        >
          {(field) => <field.TextField label={NAME_LABEL} />}
        </form.AppField>
        <form.AppField
          name="slug"
          validators={{
            onBlur: z.string().min(1, "Slug is required"),
          }}
        >
          {(field) => (
            <field.TextField
              label={SLUG_LABEL}
              inputClassName="-ms-px rounded-s-none shadow-none"
              startAdornment={
                <span className="border-input bg-background text-muted-foreground -z-10 inline-flex items-center rounded-s-lg border px-3 text-sm">
                  dashboard/
                </span>
              }
            />
          )}
        </form.AppField>
      </FieldGroup>
      <footer className="mt-8 flex justify-end">
        <Button type="submit" loading={isPending}>
          Update Organization
        </Button>
      </footer>
    </form>
  );
};
