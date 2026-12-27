import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { callsIn, parityProblems } from "@repo/contract/surface-parity";

const SIGNING_IN = "How a person signs in here. Each surface has its own way to.";
const NOT_ON_THE_CONTRACT = "Not on the contract yet: only better-auth's own client has it.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    "authClient.device": SIGNING_IN,
    "authClient.device.approve": SIGNING_IN,
    "authClient.device.deny": SIGNING_IN,
    "authClient.emailOtp.sendVerificationOtp": SIGNING_IN,
    "authClient.organization.acceptInvitation": NOT_ON_THE_CONTRACT,
    "authClient.organization.cancelInvitation": NOT_ON_THE_CONTRACT,
    "authClient.organization.create": NOT_ON_THE_CONTRACT,
    "authClient.organization.delete": NOT_ON_THE_CONTRACT,
    "authClient.organization.inviteMember": NOT_ON_THE_CONTRACT,
    "authClient.organization.leave": NOT_ON_THE_CONTRACT,
    "authClient.organization.rejectInvitation": NOT_ON_THE_CONTRACT,
    "authClient.organization.removeMember": NOT_ON_THE_CONTRACT,
    "authClient.organization.setActive":
      "Which organization the dashboard opens on. Every other surface names one in each call.",
    "authClient.organization.update": NOT_ON_THE_CONTRACT,
    "authClient.organization.updateMemberRole": NOT_ON_THE_CONTRACT,
    "authClient.signIn.emailOtp": SIGNING_IN,
    "authClient.signIn.social": SIGNING_IN,
    "authClient.signOut": SIGNING_IN,
    "authClient.subscription.billingPortal": NOT_ON_THE_CONTRACT,
    "authClient.subscription.list": NOT_ON_THE_CONTRACT,
    "authClient.subscription.upgrade": NOT_ON_THE_CONTRACT,
    "authClient.updateUser": NOT_ON_THE_CONTRACT,
    "authClient.useSession": SIGNING_IN,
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
