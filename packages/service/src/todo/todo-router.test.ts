import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createOwner } from "../test-support/organization.test-utils.ts";
import { signedInSession } from "../test-support/session.fixture.ts";
import { todoRouter } from "./todo-router.ts";

const insertTodo = async (values: typeof todo.$inferInsert) => {
  const [created] = await db.insert(todo).values(values).returning();
  assert.ok(created);

  return created;
};

const storedTodos = async () => await db.query.todo.findMany({ orderBy: { title: "asc" } });

describe("todoRouter input", () => {
  const caller = createRouterClient(todoRouter, { context: { db, session: signedInSession } });

  test("rejects a blank title", async () => {
    await assert.rejects(caller.create({ slug: "acme", title: "  " }), { code: "BAD_REQUEST" });
  });

  test("rejects an update that changes nothing", async () => {
    await assert.rejects(caller.update({ id: randomUUID(), slug: "acme" }), {
      code: "BAD_REQUEST",
    });
  });

  test("rejects an id that is not a UUID", async () => {
    await assert.rejects(caller.delete({ id: "1", slug: "acme" }), { code: "BAD_REQUEST" });
  });
});

describe("todoRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("lists only the organization's todos, newest first", async () => {
    const acme = await createOwner("acme");
    const globex = await createOwner("globex");
    const organizationId = acme.organization.id;
    await insertTodo({ createdAt: new Date("2024-01-02"), organizationId, title: "Second" });
    await insertTodo({ createdAt: new Date("2024-01-03"), organizationId, title: "Third" });
    await insertTodo({ createdAt: new Date("2024-01-01"), organizationId, title: "First" });
    await insertTodo({ organizationId: globex.organization.id, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todos } = await caller.list({ slug: "acme" });

    assert.deepEqual(
      todos.map((item) => item.title),
      ["Third", "Second", "First"],
    );
  });

  test("creates a trimmed todo in the organization the slug names", async () => {
    const acme = await createOwner("acme");
    await createOwner("globex");
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: created } = await caller.create({ slug: "acme", title: " First " });

    assert.equal(created.title, "First");
    assert.equal(created.completed, false);
    assert.equal(created.organizationId, acme.organization.id);
    assert.deepEqual(await storedTodos(), [created]);
  });

  test("writes nothing when the input is rejected", async () => {
    const acme = await createOwner("acme");
    const existing = await insertTodo({ organizationId: acme.organization.id, title: "First" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    await assert.rejects(caller.create({ slug: "acme", title: "  " }), { code: "BAD_REQUEST" });
    await assert.rejects(caller.update({ id: existing.id, slug: "acme" }), { code: "BAD_REQUEST" });

    assert.deepEqual(await storedTodos(), [existing]);
  });

  test("updates a title without overwriting completed, and stamps updatedAt", async () => {
    const acme = await createOwner("acme");

    const existing = await insertTodo({
      completed: true,
      organizationId: acme.organization.id,
      title: "First",
      updatedAt: new Date("2024-01-01"),
    });

    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: updated } = await caller.update({
      id: existing.id,
      slug: "acme",
      title: " Updated ",
    });

    assert.equal(updated.title, "Updated");
    assert.equal(updated.completed, true);
    assert.ok(updated.updatedAt > existing.updatedAt);
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("updates completed without overwriting the title", async () => {
    const acme = await createOwner("acme");
    const existing = await insertTodo({ organizationId: acme.organization.id, title: "First" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: updated } = await caller.update({
      completed: true,
      id: existing.id,
      slug: "acme",
    });

    assert.equal(updated.completed, true);
    assert.equal(updated.title, "First");
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("deletes the todo and leaves the organization's others", async () => {
    const acme = await createOwner("acme");
    const organizationId = acme.organization.id;
    const doomed = await insertTodo({ organizationId, title: "Doomed" });
    const kept = await insertTodo({ organizationId, title: "Kept" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    assert.deepEqual(await caller.delete({ id: doomed.id, slug: "acme" }), { todo: doomed });
    assert.deepEqual(await storedTodos(), [kept]);
  });

  test("reports NOT_FOUND for a todo that does not exist", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(todoRouter, { context: acme.context });
    const id = randomUUID();

    await assert.rejects(caller.update({ id, slug: "acme", title: "Missing" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id, slug: "acme" }), { code: "NOT_FOUND" });
  });

  test("reports NOT_FOUND for another organization's todo, and leaves it untouched", async () => {
    const acme = await createOwner("acme");
    const globex = await createOwner("globex");
    const theirs = await insertTodo({ organizationId: globex.organization.id, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    await assert.rejects(caller.update({ id: theirs.id, slug: "acme", title: "Mine" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id: theirs.id, slug: "acme" }), { code: "NOT_FOUND" });

    assert.deepEqual(await storedTodos(), [theirs]);
  });

  test("refuses every procedure to a caller outside the organization", async () => {
    const acme = await createOwner("acme");
    const globex = await createOwner("globex");
    const theirs = await insertTodo({ organizationId: globex.organization.id, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });
    const refused = { code: "UNAUTHORIZED" };

    await assert.rejects(caller.list({ slug: "globex" }), refused);
    await assert.rejects(caller.create({ slug: "globex", title: "Mine" }), refused);
    await assert.rejects(caller.update({ id: theirs.id, slug: "globex", title: "Mine" }), refused);
    await assert.rejects(caller.delete({ id: theirs.id, slug: "globex" }), refused);

    assert.deepEqual(await storedTodos(), [theirs]);
  });
});
