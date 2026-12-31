import { z } from "zod";

import { describeResponse } from "./app-session.ts";

const firstOrganizationSlug = async (baseUrl: string, cookie: string) => {
  const response = await fetch(`${baseUrl}/api/auth/organization/list`, {
    headers: { cookie, origin: baseUrl },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`organization list failed: ${await describeResponse(response)}`);
  }

  const [first] = z.array(z.object({ slug: z.string() })).parse(await response.json());

  if (first === undefined) {
    throw new Error("signed-in user has no organization — the seed did not run correctly");
  }

  return first.slug;
};

/** Whose rows the signed-in user works on: the input that names it, and where its pages live. */
export const scopeOf = async (baseUrl: string, cookie: string) => {
  const slug = await firstOrganizationSlug(baseUrl, cookie);

  return { input: { slug }, page: `/dashboard/${slug}` };
};
