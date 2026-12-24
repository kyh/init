import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inspect } from "node:util";
import { createRouterClient, ORPCError, os } from "@orpc/server";
import { z } from "zod";

import { logUnexpectedErrors } from "./log-unexpected-errors.ts";

const router = {
  badOutput: os
    .output(z.object({ email: z.string(), id: z.uuid() }))
    .handler(() => ({ email: "someone@example.com", id: "someone@example.com" })),
  needsInput: os.input(z.object({ id: z.uuid() })).handler(() => null),
  refused: os.handler(() => {
    throw new ORPCError("NOT_FOUND");
  }),
  thrown: os.handler(() => {
    throw new Error("connection lost");
  }),
};

const client = createRouterClient(router, { interceptors: [logUnexpectedErrors] });

describe("logUnexpectedErrors", () => {
  it("logs a plain error and rethrows it", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.thrown(), /connection lost/u);
    assert.equal(log.mock.callCount(), 1);
  });

  it("logs which field of an output failed its schema, and never the output itself", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.badOutput(), { code: "INTERNAL_SERVER_ERROR" });

    const logged = inspect(log.mock.calls[0]?.arguments, { depth: null });

    assert.match(logged, /badOutput/u);
    assert.match(logged, /"path":\["id"\]/u);
    assert.doesNotMatch(logged, /someone@example\.com/u);
  });

  it("stays quiet about input the caller got wrong", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.needsInput({ id: "not-a-uuid" }), { code: "BAD_REQUEST" });
    assert.equal(log.mock.callCount(), 0);
  });

  it("stays quiet about a deliberate answer", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.refused(), { code: "NOT_FOUND" });
    assert.equal(log.mock.callCount(), 0);
  });
});
