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
    "authClient.useListOrganizations": "Not on organization.list yet: it reads better-auth's own.",
    "authClient.useSession": SIGNING_IN,
  },
  gaps: {
    "account.get": TODOS_ONLY,
    "organization.get": TODOS_ONLY,
    "organization.list": TODOS_ONLY,
    "waitlist.join": TODOS_ONLY,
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
