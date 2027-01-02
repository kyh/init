import { execFileSync } from "node:child_process";
import path from "node:path";

/** The account `pnpm db:seed` creates, with three todos. */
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
  execFileSync(process.execPath, [path.join(import.meta.dirname, "sign-in-code.ts"), email], {
    encoding: "utf-8",
  }).trim();

/** Signs `email` in through the real email-code endpoint and returns the session cookie header. */
export const signIn = async (baseUrl: string, email = SEEDED_EMAIL) => {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/email-otp`, {
    body: JSON.stringify({ email, otp: mintSignInCode(email) }),
    headers: { "content-type": "application/json", origin: baseUrl },
    method: "POST",
    signal: deadline(),
  });

  if (!response.ok) {
    throw new Error(
      `sign-in as ${email} failed: ${await describeResponse(response)}. ${
        response.status === 429
          ? "That is the sign-in rate limit: wait a minute."
          : "Is the database seeded? (pnpm db:seed)"
      }`,
    );
  }

  const cookies = response.headers.getSetCookie();

  if (cookies.length === 0) {
    throw new Error("sign-in succeeded but set no session cookie");
  }

  return cookies.map((value) => value.split(";")[0]).join("; ");
};
