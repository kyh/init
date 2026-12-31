import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { callsIn, parityProblems } from "@repo/contract/surface-parity";

const SIGNING_IN = "How a person signs in here. Each surface has its own way to.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    // if: cli
    "authClient.device": SIGNING_IN,
    "authClient.device.approve": SIGNING_IN,
    "authClient.device.deny": SIGNING_IN,
    // end: cli
    // if: mcp
    "authClient.oauth2.consent":
      "Where a person lets an app in. An app that could allow itself would need no consent.",
    // end: mcp
    "authClient.emailOtp.sendVerificationOtp": SIGNING_IN,
    // if: organizations
    "authClient.organization.setActive":
      "Which organization the dashboard opens on. Every other surface names one in each call.",
    // end: organizations
    "authClient.signIn.emailOtp": SIGNING_IN,
    "authClient.signIn.social": SIGNING_IN,
    "authClient.signOut": SIGNING_IN,
    "authClient.useSession": SIGNING_IN, // if: marketing
    "fetch /api/account/avatar":
      "It takes an image file from the person's device, which a tool or a JSON call can't carry.",
  },
  gaps: {},
};

const files = await readdir(import.meta.dirname, { recursive: true });

const sources = await Promise.all(
  files.flatMap((file) =>
    /(?<!\.test)\.tsx?$/u.test(file)
      ? [readFile(path.join(import.meta.dirname, file), "utf-8")]
      : [],
  ),
);

test("the web app does what the contract does, or says why not", () => {
  assert.deepEqual(parityProblems(EXCEPTIONS, sources.flatMap(callsIn)), []);
});
