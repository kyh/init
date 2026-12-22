"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { ImageIcon } from "lucide-react";
import { useAppForm } from "#/lib/form.ts";
import { z } from "zod";

import type { Session } from "@repo/service/auth/auth";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";

const avatarResponseSchema = z.object({ url: z.string() });

type ToastId = string | number | undefined;

interface ProfileFormProps {
  user: Session["user"];
}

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

  return file === null ? "" : avatarResponseSchema.parse(await response.json()).url;
};

const useProfileImage = () => {
  const router = useRouter();

  return useMutation({
    mutationFn: async (file: File | null) =>
      await authClient.updateUser({
        image: await storeProfileImage(file),
      }),
    networkMode: "always",
    onError: (error, _file, toastId: ToastId) => {
      toast.error(authFailureOf(error).message, { id: toastId });
    },
    onMutate: (file) => (file === null ? undefined : toast.loading("Uploading profile image...")),
    onSuccess: (_data, file, toastId: ToastId) => {
      toast.success(
        file === null
          ? "Profile image removed successfully"
          : "Profile image uploaded successfully",
        { id: toastId },
      );
      router.refresh();
    },
  });
};

const useDisplayName = () =>
  useMutation({
    mutationFn: async (name: string) => await authClient.updateUser({ name }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: () => {
      toast.success("Profile successfully updated");
    },
  });

export const ProfileForm = ({ user }: ProfileFormProps) => {
  const profileImage = useProfileImage();
  const imageAction = profileImage.isPending ? profileImage.variables : undefined;
  const displayName = useDisplayName();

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
          htmlFor="profile-image-upload"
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
            id="profile-image-upload"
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
              render={<label htmlFor="profile-image-upload" />}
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
          <p className="text-muted-foreground mt-2 text-xs leading-5">JPG, GIF or PNG. 1MB max.</p>
        </div>
      </div>
      <FieldGroup className="gap-6">
        <form.AppField
          name="displayName"
          validators={{
            onBlur: z.string().min(1, "Name is required"),
          }}
        >
          {(field) => (
            <field.TextField
              label="Name"
              placeholder="Your name"
              description="This is the name that will be displayed on your profile and in emails."
            />
          )}
        </form.AppField>
        <Field className="gap-1">
          <FieldLabel htmlFor="profile-email">Email</FieldLabel>
          <FieldContent>
            <Input id="profile-email" placeholder="Email" value={user.email} disabled />
          </FieldContent>
          <FieldDescription>
            Please contact support if you need to change your email address.
          </FieldDescription>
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
