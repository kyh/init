"use client";

import { useId } from "react";
import Image from "next/image";
import { Button } from "@repo/ui/components/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageIcon } from "lucide-react";
import { TextFieldSkeleton } from "#/components/form/text-field-skeleton.tsx";
import { useAppForm } from "#/lib/form.ts";
import { z } from "zod";

import {
  invalidateAccount,
  renameAccount,
  useAccount,
} from "#/app/(dashboard)/_components/use-account.ts";
import { throwPermanentError } from "#/orpc/throw-permanent-error.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";

type ToastId = string | number | undefined;

const NAME_FIELD = {
  description: "This is the name that will be displayed on your profile and in emails.",
  label: "Name",
};

const EMAIL_FIELD = {
  description: "Please contact support if you need to change your email address.",
  label: "Email",
};

const IMAGE_HINT = (
  <p className="text-muted-foreground mt-2 text-xs leading-5">JPG, GIF or PNG. 1MB max.</p>
);

export const ProfileFormSkeleton = () => (
  <div className="space-y-8">
    <div className="flex items-center gap-x-8">
      <Skeleton className="size-24 flex-none rounded-none" />
      <div>
        <Skeleton className="h-9 w-40" />
        {IMAGE_HINT}
      </div>
    </div>
    <div className="flex flex-col gap-6">
      <TextFieldSkeleton {...NAME_FIELD} />
      <TextFieldSkeleton {...EMAIL_FIELD} />
    </div>
    <div className="flex justify-end">
      <Skeleton className="h-9 w-29" />
    </div>
  </div>
);

const formDataOf = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  return formData;
};

const storeProfileImage = async (file: File | null) => {
  const response =
    file === null
      ? await fetch("/api/account/avatar", { method: "DELETE" })
      : await fetch("/api/account/avatar", { body: formDataOf(file), method: "POST" });

  if (!response.ok) {
    throw new Error(file === null ? "Failed to remove profile image" : await response.text());
  }
};

const useProfileImage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: storeProfileImage,
    networkMode: "always",
    onError: (error, _file, toastId: ToastId) => {
      toast.error(authFailureOf(error).message, { id: toastId });
    },
    onMutate: (file) => (file === null ? undefined : toast.loading("Uploading profile image...")),
    onSuccess: async (_data, file, toastId: ToastId) => {
      toast.success(
        file === null
          ? "Profile image removed successfully"
          : "Profile image uploaded successfully",
        { id: toastId },
      );
      await invalidateAccount(queryClient);
    },
  });
};

const useDisplayName = (onSaved: (name: string) => void) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (name: string) => await authClient.updateUser({ name }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async (_data, name) => {
      toast.success("Profile successfully updated");
      renameAccount(queryClient, name);
      onSaved(name);
      await invalidateAccount(queryClient);
    },
  });
};

export const ProfileForm = () => {
  const {
    data: { user },
  } = throwPermanentError(useAccount());

  const imageInputId = useId();
  const emailId = useId();
  const profileImage = useProfileImage();
  const imageAction = profileImage.isPending ? profileImage.variables : undefined;

  const form = useAppForm({
    defaultValues: {
      displayName: user.name,
    },
    onSubmit: ({ value }) => {
      displayName.mutate(value.displayName);
    },
    validators: {
      onSubmit: z.object({
        displayName: z.string().min(1, "Name is required"),
      }),
    },
  });

  const displayName = useDisplayName((name) => {
    form.reset({ displayName: name });
  });

  const image = user.image ?? "";
  const hasImage = image !== "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-8"
    >
      <div className="col-span-full flex items-center gap-x-8">
        <label
          htmlFor={imageInputId}
          className="bg-secondary text-secondary-foreground hover:bg-secondary/80 relative cursor-pointer shadow-sm"
        >
          {hasImage ? (
            <Image
              src={image}
              alt="Profile picture"
              className="h-24 w-24 flex-none rounded-lg object-cover"
              width={96}
              height={96}
            />
          ) : (
            <div className="grid h-24 w-24 flex-none place-items-center rounded-lg">
              <ImageIcon />
            </div>
          )}
        </label>
        <div>
          <input
            id={imageInputId}
            aria-label={hasImage ? "Change profile image" : "Upload profile image"}
            className="sr-only"
            type="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";

              if (file) {
                profileImage.mutate(file);
              }
            }}
            disabled={profileImage.isPending}
          />
          <div className="flex gap-2">
            <Button
              variant="secondary"
              loading={imageAction instanceof File}
              disabled={profileImage.isPending}
              nativeButton={false}
              // oxlint-disable-next-line label-has-associated-control -- associated with the file input above via htmlFor
              render={<label htmlFor={imageInputId} />}
            >
              {hasImage ? "Change Profile Image" : "Upload Profile Image"}
            </Button>
            {hasImage && (
              <Button
                variant="ghost"
                onClick={() => {
                  profileImage.mutate(null);
                }}
                loading={imageAction === null}
                disabled={profileImage.isPending}
              >
                Remove
              </Button>
            )}
          </div>
          {IMAGE_HINT}
        </div>
      </div>
      <FieldGroup className="gap-6">
        <form.AppField
          name="displayName"
          validators={{
            onBlur: z.string().min(1, "Name is required"),
          }}
        >
          {(field) => <field.TextField {...NAME_FIELD} placeholder="Your name" />}
        </form.AppField>
        <Field className="gap-1">
          <FieldLabel htmlFor={emailId}>{EMAIL_FIELD.label}</FieldLabel>
          <FieldContent>
            <Input id={emailId} placeholder="Email" value={user.email} disabled />
          </FieldContent>
          <FieldDescription>{EMAIL_FIELD.description}</FieldDescription>
        </Field>
      </FieldGroup>
      <footer className="flex justify-end">
        <Button type="submit" loading={displayName.isPending}>
          Update Profile
        </Button>
      </footer>
    </form>
  );
};
