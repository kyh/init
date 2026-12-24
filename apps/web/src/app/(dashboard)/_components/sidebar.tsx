"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FALLBACK_ORGANIZATION_SLUG, slugify } from "@repo/permissions/slug";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/components/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Button } from "@repo/ui/components/button";
import { FieldGroup } from "@repo/ui/components/field";
import { Logo } from "@repo/ui/components/logo";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
  CheckIcon,
  CheckSquareIcon,
  CreditCardIcon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  Users2Icon,
} from "lucide-react";
import { useAppForm } from "#/lib/form.ts";
import { z } from "zod";

import type { RouterOutputs } from "@repo/contract";
import {
  invalidateAccount,
  invalidateOrganizations,
  useAccount,
  useOrganizations,
} from "#/app/(dashboard)/_components/use-account.ts";
import { discardSlug } from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";
import { NavLink } from "#/components/nav.tsx";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";

interface UserDropdownProps {
  slug?: string;
  email: string;
  organizations: RouterOutputs["organization"]["list"]["organizations"];
}

const useCreateOrganization = (onCreated: () => void) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (name: string) =>
      await authClient.organization.create({
        keepCurrentActiveOrganization: false,
        name,
        slug: slugify(name) || FALLBACK_ORGANIZATION_SLUG,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: async (created) => {
      onCreated();

      if (discardSlug(queryClient, created.slug)) {
        router.refresh();
      }

      router.push(`/dashboard/${created.slug}`);
      toast.success("Organization created successfully");
      await invalidateOrganizations(queryClient);
    },
  });
};

const useSignOut = () =>
  useMutation({
    mutationFn: async () => await authClient.signOut(),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: () => {
      window.location.assign("/");
    },
  });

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

const UserDropdown = ({ slug, email, organizations }: UserDropdownProps) => {
  const [isOrganizationsDialogOpen, setIsOrganizationsDialogOpen] = useState(false);

  const createOrganization = useCreateOrganization(() => {
    setIsOrganizationsDialogOpen(false);
  });

  const signOut = useSignOut();
  const setActiveOrganization = useSetActiveOrganization();

  const form = useAppForm({
    defaultValues: {
      name: "",
    },
    onSubmit: ({ value, formApi }) => {
      createOrganization.mutate(value.name, {
        onSuccess: () => {
          formApi.reset({ name: "" });
        },
      });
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
    <Dialog open={isOrganizationsDialogOpen} onOpenChange={setIsOrganizationsDialogOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger className="mt-auto cursor-pointer">
          <Avatar className="size-9">
            <AvatarFallback className="animate-in fade-in uppercase">
              {email.slice(0, 1)}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" alignOffset={8} sideOffset={8}>
          <DropdownMenuGroup>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <p className="text-sm leading-none font-medium">{email}</p>
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLinkItem render={<Link href="/dashboard/account" />}>
              Account Settings
            </DropdownMenuLinkItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Switch Organizations</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-[300px] max-w-56 overflow-y-auto">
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
                      <AvatarFallback className="animate-in fade-in uppercase">
                        {org.name.slice(0, 1)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="ml-2">{org.name}</span>
                    <CheckIcon
                      className={cn(
                        "ml-auto size-4",
                        slug === org.slug ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </DropdownMenuLinkItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="flex w-full gap-2"
                  onClick={() => {
                    setIsOrganizationsDialogOpen(true);
                  }}
                >
                  <PlusIcon className="size-4" />
                  Create an Organization
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="flex w-full gap-2"
            onClick={() => {
              signOut.mutate();
            }}
          >
            <LogOutIcon className="size-4" />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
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

const PAGES = [
  { exact: true, icon: CheckSquareIcon, label: "Todos", path: "" },
  { exact: false, icon: Users2Icon, label: "Members", path: "/members" },
  { exact: false, icon: CreditCardIcon, label: "Billing", path: "/billing" },
  { exact: false, icon: SettingsIcon, label: "Settings", path: "/settings" },
];

const PAGE_LINK_CLASS_NAME =
  "group text-muted-foreground hover:text-foreground data-[state=active]:text-foreground flex flex-col items-center gap-1 p-2 text-xs transition";

const SidebarFrame = (props: { children: React.ReactNode }) => (
  <nav className="sticky top-0 flex h-dvh w-[80px] flex-col items-center overflow-x-hidden overflow-y-auto px-4 py-[26px]">
    {props.children}
  </nav>
);

const SidebarPages = ({ slug }: { slug?: string }) => {
  const rootUrl = slug === undefined ? undefined : `/dashboard/${slug}`;
  const logo = <Logo className="bg-muted text-primary size-10 rounded-lg" />;

  return (
    <div className="flex flex-col">
      <div className="flex justify-center pb-2">
        {rootUrl === undefined ? (
          logo
        ) : (
          <NavLink href={rootUrl}>
            {logo}
            <span className="sr-only">Init</span>
          </NavLink>
        )}
      </div>
      {PAGES.map((page) => {
        const content = (
          <>
            <span className="group-hover:bg-secondary group-data-[state=active]:bg-secondary flex size-9 items-center justify-center rounded-lg transition">
              <page.icon className="size-4" />
            </span>
            <span>{page.label}</span>
          </>
        );

        return rootUrl === undefined ? (
          <span key={page.label} className={PAGE_LINK_CLASS_NAME}>
            {content}
          </span>
        ) : (
          <NavLink
            key={page.label}
            href={`${rootUrl}${page.path}`}
            exact={page.exact}
            className={PAGE_LINK_CLASS_NAME}
          >
            {content}
          </NavLink>
        );
      })}
    </div>
  );
};

export const SidebarSkeleton = () => (
  <SidebarFrame>
    <SidebarPages />
    <Skeleton className="mt-auto size-9 shrink-0 rounded-full" />
  </SidebarFrame>
);

export const Sidebar = () => {
  const params = useParams<{ slug: string | undefined }>();

  const {
    data: { activeOrganizationId, user },
  } = useAccount();

  const { data } = useOrganizations();
  const organizations = data?.organizations ?? [];

  const fallback =
    organizations.find((organization) => organization.id === activeOrganizationId) ??
    organizations[0];

  return (
    <SidebarFrame>
      <SidebarPages slug={params.slug ?? fallback?.slug} />
      <UserDropdown slug={params.slug} email={user.email} organizations={organizations} />
    </SidebarFrame>
  );
};
