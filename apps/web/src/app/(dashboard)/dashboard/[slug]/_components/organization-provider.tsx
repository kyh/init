"use client";

import { createContext, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ORPCError } from "@orpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";

import { orpc } from "#/orpc/browser.ts";

const OrganizationContext = createContext<string | undefined>(undefined);

/** The id of the organization whose page this is: what its data is fetched and cached by. */
export const useOrganizationId = () => {
  const organizationId = use(OrganizationContext);

  if (organizationId === undefined) {
    throw new Error("useOrganizationId needs an OrganizationPage above it");
  }

  return organizationId;
};

interface OrganizationProviderProps {
  children: React.ReactNode;
  /** The page's path below the slug. */
  path: string;
  /** What the slug named when the server rendered the page, which can be long ago for a kept page. */
  renderedId: string | undefined;
  slug: string;
}

/**
 * The one place a slug becomes an id. The user's organization list decides, so a kept page follows a
 * slug that has passed to another organization. When the slug names none, the page keeps the
 * organization it had: renamed, it moves to the new URL; gone, its own queries say so.
 */
export const OrganizationProvider = ({
  children,
  path,
  renderedId,
  slug,
}: OrganizationProviderProps) => {
  const router = useRouter();

  const {
    data: { organizations },
  } = useSuspenseQuery(orpc.organization.list.queryOptions());

  const [lastId, setLastId] = useState(renderedId);
  const id = organizations.find((organization) => organization.slug === slug)?.id ?? lastId;

  if (id !== lastId) {
    setLastId(id);
  }

  const currentSlug = organizations.find((organization) => organization.id === id)?.slug ?? slug;

  useEffect(() => {
    if (currentSlug !== slug) {
      router.replace(`/dashboard/${currentSlug}${path}`);
    }
  }, [currentSlug, path, router, slug]);

  if (id === undefined) {
    throw new ORPCError("NOT_FOUND", { message: "Organization not found" });
  }

  return (
    <OrganizationContext key={id} value={id}>
      {children}
    </OrganizationContext>
  );
};
