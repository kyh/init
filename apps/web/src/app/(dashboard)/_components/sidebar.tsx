"use client";

import type { Organization } from "better-auth/plugins/organization";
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
  DialogTrigger,
} from "@repo/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { FieldGroup } from "@repo/ui/components/field";
import { Logo } from "@repo/ui/components/logo";
import { toast } from "@repo/ui/components/sonner";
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

import type { Session } from "@repo/service/auth/auth";
import { NavLink } from "#/components/nav.tsx";
import { authClient } from "#/lib/auth-client.ts";

interface UserDropdownProps {
  slug?: string;
  user: Session["user"];
  organizations: Organization[];
}

const UserDropdown = ({ slug, user, organizations }: UserDropdownProps) => {
  const [isOrganizationsDialogOpen, setIsOrganizationsDialogOpen] = useState(false);
  const router = useRouter();

  const form = useAppForm({
    defaultValues: {
      name: "",
    },
    onSubmit: async ({ value, formApi }) => {
      await authClient.organization.create({
        fetchOptions: {
          onError: (ctx) => {
            toast.error(ctx.error.message);
          },
          onSuccess: (ctx) => {
            setIsOrganizationsDialogOpen(false);
            router.push(`/dashboard/${z.object({ slug: z.string() }).parse(ctx.data).slug}`);
            toast.success("Organization created successfully");
          },
        },
        keepCurrentActiveOrganization: false,
        name: value.name,
        slug: slugify(value.name) || FALLBACK_ORGANIZATION_SLUG,
      });

      formApi.reset({ name: "" });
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

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onError: (ctx) => {
          toast.error(ctx.error.message);
        },
        onSuccess: () => {
          router.replace("/");
        },
      },
    });
  };

  return (
    <Dialog open={isOrganizationsDialogOpen} onOpenChange={setIsOrganizationsDialogOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger className="mt-auto cursor-pointer">
          <Avatar className="size-9">
            <AvatarFallback className="animate-in fade-in uppercase">
              {user.email.slice(0, 1)}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" alignOffset={8} sideOffset={8}>
          <DropdownMenuGroup>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <p className="text-sm leading-none font-medium">{user.email}</p>
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href="/dashboard/account" />}>
              Account Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Switch Organizations</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-[300px] max-w-56 overflow-y-auto">
                {organizations.map((org) => (
                  <DropdownMenuItem
                    key={org.id}
                    render={
                      <Link
                        href={`/dashboard/${org.slug}`}
                        className="inline-flex w-full items-center font-normal"
                        onClick={() => {
                          void authClient.organization.setActive({
                            organizationId: org.id,
                          });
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
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DialogTrigger
                  nativeButton={false}
                  render={<DropdownMenuItem className="flex w-full gap-2" />}
                >
                  <PlusIcon className="size-4" />
                  Create an Organization
                </DialogTrigger>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="flex w-full gap-2"
            onClick={() => {
              void handleSignOut();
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
                <form.SubmitButton>Create Organization</form.SubmitButton>
              </div>
            </FieldGroup>
          </form.AppForm>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface SidebarProps {
  user: Session["user"];
}

export const Sidebar = ({ user }: SidebarProps) => {
  const params = useParams<{ slug: string | undefined }>();

  const { data: organizations } = authClient.useListOrganizations();
  const { data: activeOrganization } = authClient.useActiveOrganization();

  const rootUrl = `/dashboard/${params.slug ?? activeOrganization?.slug}`;

  const pageLinks = [
    { exact: true, href: rootUrl, icon: CheckSquareIcon, label: "Todos" },
    { href: `${rootUrl}/members`, icon: Users2Icon, label: "Members" },
    { href: `${rootUrl}/billing`, icon: CreditCardIcon, label: "Billing" },
    { href: `${rootUrl}/settings`, icon: SettingsIcon, label: "Settings" },
  ];

  return (
    <nav className="sticky top-0 flex h-dvh w-[80px] flex-col items-center overflow-x-hidden overflow-y-auto px-4 py-[26px]">
      <div className="flex flex-col">
        <div className="flex justify-center pb-2">
          <NavLink href={rootUrl}>
            <Logo className="bg-muted text-primary size-10 rounded-lg" />
            <span className="sr-only">Init</span>
          </NavLink>
        </div>
        {pageLinks.map((link) => (
          <NavLink
            key={link.href}
            href={link.href}
            exact={link.exact}
            className="group flex flex-col items-center gap-1 p-2 text-xs"
          >
            <span className="group-hover:bg-secondary group-data-[state=active]:bg-secondary flex size-9 items-center justify-center rounded-lg transition">
              <link.icon className="size-4" />
            </span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </div>
      <UserDropdown slug={params.slug} user={user} organizations={organizations ?? []} />
    </nav>
  );
};
