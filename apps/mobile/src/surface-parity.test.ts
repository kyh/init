import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { callsIn, parityProblems } from "@repo/contract/surface-parity";

const SIGNING_IN = "How a person signs in here. Each surface has its own way to.";
const TODOS_ONLY = "The mobile starter is sign-in and todos. The rest is on the web.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    "authClient.emailOtp.sendVerificationOtp": SIGNING_IN,
    "authClient.getCookie": SIGNING_IN,
    "authClient.signIn.emailOtp": SIGNING_IN,
    "authClient.signOut": SIGNING_IN,
    "authClient.useSession": SIGNING_IN,
  },
  gaps: {
    "account.get": TODOS_ONLY,
    "account.update": TODOS_ONLY,
    // if: billing
    "billing.get": TODOS_ONLY,
    "billing.portal": TODOS_ONLY,
    "billing.upgrade": TODOS_ONLY,
    // end: billing
    "connection.list": TODOS_ONLY, // if: mcp
    "connection.revoke": TODOS_ONLY, // if: mcp
    // if: organizations
    "invitation.accept": TODOS_ONLY,
    "invitation.cancel": TODOS_ONLY,
    "invitation.create": TODOS_ONLY,
    "invitation.decline": TODOS_ONLY,
    "invitation.list": TODOS_ONLY,
    "member.remove": TODOS_ONLY,
    "member.update": TODOS_ONLY,
    "organization.create": TODOS_ONLY,
    "organization.delete": TODOS_ONLY,
    "organization.get": TODOS_ONLY,
    "organization.leave": TODOS_ONLY,
    "organization.update": TODOS_ONLY,
    // end: organizations
    "waitlist.join": TODOS_ONLY, // if: marketing
  },
};

const files = await readdir(import.meta.dirname, { recursive: true });

const sources = await Promise.all(
  files.flatMap((file) =>
    /(?<!\.test)\.tsx?$/u.test(file)
      ? [readFile(path.join(import.meta.dirname, file), "utf-8")]
      : [],
  ),
);

test("the mobile app does what the contract does, or says why not", () => {
  assert.deepEqual(parityProblems(EXCEPTIONS, sources.flatMap(callsIn)), []);
});
