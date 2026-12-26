"use client";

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
import { CheckSquareIcon, CreditCardIcon, LogOutIcon } from "lucide-react";

import { useAccount } from "#/app/(dashboard)/_components/use-account.ts";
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
  const signOut = useSignOut();

  return (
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
  );
};

const PAGES = [
  { exact: true, href: "/dashboard", icon: CheckSquareIcon, label: "Todos" },
  { exact: false, href: "/dashboard/billing", icon: CreditCardIcon, label: "Billing" },
];

const PAGE_LINK_CLASS_NAME =
  "group text-muted-foreground hover:text-foreground data-[state=active]:text-foreground flex flex-col items-center gap-1 p-2 text-xs transition";

const SidebarFrame = (props: { children: React.ReactNode }) => (
  <nav className="sticky top-0 flex h-dvh w-[80px] flex-col items-center overflow-x-hidden overflow-y-auto px-4 py-[26px]">
    {props.children}
  </nav>
);

const SidebarPages = () => (
  <div className="flex flex-col">
    <div className="flex justify-center pb-2">
      <NavLink href="/dashboard">
        <Logo className="bg-muted text-primary size-10 rounded-lg" />
        <span className="sr-only">Init</span>
      </NavLink>
    </div>
    {PAGES.map((page) => (
      <NavLink
        key={page.label}
        href={page.href}
        exact={page.exact}
        className={PAGE_LINK_CLASS_NAME}
      >
        <span className="group-hover:bg-secondary group-data-[state=active]:bg-secondary flex size-9 items-center justify-center rounded-lg transition">
          <page.icon className="size-4" />
        </span>
        <span>{page.label}</span>
      </NavLink>
    ))}
  </div>
);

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
      <SidebarPages />
      <UserDropdown email={user.email} />
    </SidebarFrame>
  );
};
