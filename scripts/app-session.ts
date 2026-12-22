import { execFileSync } from "node:child_process";
import { z } from "zod";

/** The account `pnpm db:seed` creates, with a personal organization and three todos. */
export const SEEDED_EMAIL = "dev@init.local";

const deadline = () => AbortSignal.timeout(15_000);

/** What a failed response said, for an error that names the step that broke. */
export const describeResponse = async (response: Response) => {
  const body = await response.text().catch(() => "<unreadable body>");
  const trimmed = body.replaceAll(/\s+/gu, " ").trim();

  return `HTTP ${response.status} — ${trimmed.slice(0, 400) || "<empty body>"}`;
};

/** A fresh sign-in code for `email`, minted straight into the database. */
export const mintSignInCode = (email: string) =>
  execFileSync("pnpm", ["--silent", "sign-in-code", email], { encoding: "utf-8" }).trim();

/** Signs `email` in through the real email-code endpoint and returns each `Set-Cookie` it answers. */
export const signInCookies = async (baseUrl: string, email = SEEDED_EMAIL) => {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/email-otp`, {
    body: JSON.stringify({ email, otp: mintSignInCode(email) }),
    headers: { "content-type": "application/json", origin: baseUrl },
    method: "POST",
    signal: deadline(),
  });

  if (!response.ok) {
    throw new Error(
      `sign-in as ${email} failed: ${await describeResponse(response)}. ` +
        "Is the database seeded? (pnpm db:seed)",
    );
  }

  const cookies = response.headers.getSetCookie();

  if (cookies.length === 0) {
    throw new Error("sign-in succeeded but set no session cookie");
  }

  return cookies;
};

/** Signs `email` in and returns the session cookie header. */
export const signIn = async (baseUrl: string, email = SEEDED_EMAIL) => {
  const cookies = await signInCookies(baseUrl, email);

  return cookies.map((value) => value.split(";")[0]).join("; ");
};

/** The slug of the signed-in user's first organization. */
export const firstOrganizationSlug = async (baseUrl: string, cookie: string) => {
  const response = await fetch(`${baseUrl}/api/auth/organization/list`, {
    headers: { cookie, origin: baseUrl },
    signal: deadline(),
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
