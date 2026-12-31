"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Logo } from "@repo/ui/components/logo";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import {
  CheckSquareIcon,
  CreditCardIcon,
  LogOutIcon,
  SettingsIcon,
  Users2Icon,
} from "lucide-react";

import { useAccount } from "#/app/(dashboard)/_components/use-account.ts";
import {
  CreateOrganizationDialog,
  OrganizationMenu,
} from "#/app/(dashboard)/_components/organization-menu.tsx";
import { useDashboardUrl } from "#/app/(dashboard)/dashboard/[slug]/_components/use-scope.ts";
import { NavLink } from "#/components/nav.tsx";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";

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

const UserDropdown = ({ email }: { email: string }) => {
  const [isCreating, setIsCreating] = useState(false); // if: organizations
  const signOut = useSignOut();

  return (
    // if: organizations
    <>
      {
        // end: organizations
      }
      <DropdownMenu>
        <DropdownMenuTrigger className="mt-auto cursor-pointer">
          <Avatar className="size-9">
            <AvatarFallback>{email.slice(0, 1)}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" alignOffset={8} sideOffset={8}>
          <DropdownMenuGroup>
            <DropdownMenuLabel>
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
          {
            // if: organizations
          }
          <DropdownMenuGroup>
            <OrganizationMenu
              onCreate={() => {
                setIsCreating(true);
              }}
            />
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {
            // end: organizations
          }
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
      {
        // if: organizations
      }
      <CreateOrganizationDialog open={isCreating} onOpenChange={setIsCreating} />
    </>
    // end: organizations
  );
};

const PAGES = [
  { exact: true, icon: CheckSquareIcon, label: "Todos", path: "" },
  { exact: false, icon: Users2Icon, label: "Members", path: "/members" }, // if: organizations
  { exact: false, icon: CreditCardIcon, label: "Billing", path: "/billing" }, // if: billing
  { exact: false, icon: SettingsIcon, label: "Settings", path: "/settings" }, // if: organizations
];

const PAGE_LINK_CLASS_NAME =
  "group text-muted-foreground hover:text-foreground data-[state=active]:text-foreground flex flex-col items-center gap-1 p-2 text-xs transition";

const SidebarFrame = (props: { children: React.ReactNode }) => (
  <nav className="sticky top-0 flex h-dvh w-20 flex-col items-center overflow-x-hidden overflow-y-auto px-4 py-6.5">
    {props.children}
  </nav>
);

const SidebarPages = ({ rootUrl }: { rootUrl?: string }) => {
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
  const {
    data: { user },
  } = useAccount();

  return (
    <SidebarFrame>
      <SidebarPages rootUrl={useDashboardUrl()} />
      <UserDropdown email={user.email} />
    </SidebarFrame>
  );
};
