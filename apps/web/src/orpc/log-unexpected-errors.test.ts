import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRouterClient, ORPCError, os } from "@orpc/server";
import { z } from "zod";

import { logUnexpectedErrors } from "./log-unexpected-errors.ts";

const router = {
  badOutput: os.output(z.object({ id: z.uuid() })).handler(() => ({ id: "not-a-uuid" })),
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

  it("logs an output that fails its schema, which oRPC throws as an ORPCError", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.badOutput(), { code: "INTERNAL_SERVER_ERROR" });
    assert.equal(log.mock.callCount(), 1);
  });

  it("stays quiet about a deliberate answer", async (t) => {
    const log = t.mock.method(console, "error", () => {});

    await assert.rejects(client.refused(), { code: "NOT_FOUND" });
    assert.equal(log.mock.callCount(), 0);
  });
});
