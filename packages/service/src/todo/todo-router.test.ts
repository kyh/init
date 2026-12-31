import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createScope } from "../test-support/scope.test-utils.ts";
import { signedInSession } from "../test-support/session.fixture.ts";
import { todoRouter } from "./todo-router.ts";

const insertTodo = async (values: typeof todo.$inferInsert) => {
  const [created] = await db.insert(todo).values(values).returning();
  assert.ok(created);

  return created;
};

const storedTodos = async () => await db.query.todo.findMany({ orderBy: { title: "asc" } });

// if: organizations
const scope = { slug: "acme" };
// else: const scope = {};
// end: organizations

describe("todoRouter input", () => {
  const caller = createRouterClient(todoRouter, { context: { db, session: signedInSession } });

  test("rejects a blank title", async () => {
    await assert.rejects(caller.create({ ...scope, title: "  " }), { code: "BAD_REQUEST" });
  });

  test("rejects an update that changes nothing", async () => {
    await assert.rejects(caller.update({ id: randomUUID(), ...scope }), {
      code: "BAD_REQUEST",
    });
  });

  test("rejects an id that is not a UUID", async () => {
    await assert.rejects(caller.delete({ id: "1", ...scope }), { code: "BAD_REQUEST" });
  });
});

describe("todoRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("lists only the owner's todos, newest first", async () => {
    const acme = await createScope("acme");
    const globex = await createScope("globex");
    const { ownerId } = acme;
    await insertTodo({ createdAt: new Date("2024-01-02"), ownerId, title: "Second" });
    await insertTodo({ createdAt: new Date("2024-01-03"), ownerId, title: "Third" });
    await insertTodo({ createdAt: new Date("2024-01-01"), ownerId, title: "First" });
    await insertTodo({ ownerId: globex.ownerId, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todos } = await caller.list(acme.scope);

    assert.deepEqual(
      todos.map((item) => item.title),
      ["Third", "Second", "First"],
    );
  });

  test("creates a trimmed todo for the owner the input names", async () => {
    const acme = await createScope("acme");
    await createScope("globex");
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: created } = await caller.create({ ...acme.scope, title: " First " });

    assert.equal(created.title, "First");
    assert.equal(created.completed, false);
    assert.equal(created.ownerId, acme.ownerId);
    assert.deepEqual(await storedTodos(), [created]);
  });

  test("writes nothing when the input is rejected", async () => {
    const acme = await createScope("acme");
    const existing = await insertTodo({ ownerId: acme.ownerId, title: "First" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    await assert.rejects(caller.create({ ...acme.scope, title: "  " }), { code: "BAD_REQUEST" });
    await assert.rejects(caller.update({ id: existing.id, ...acme.scope }), {
      code: "BAD_REQUEST",
    });

    assert.deepEqual(await storedTodos(), [existing]);
  });

  test("updates a title without overwriting completed, and stamps updatedAt", async () => {
    const acme = await createScope("acme");

    const existing = await insertTodo({
      completed: true,
      ownerId: acme.ownerId,
      title: "First",
      updatedAt: new Date("2024-01-01"),
    });

    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: updated } = await caller.update({
      id: existing.id,
      ...acme.scope,
      title: " Updated ",
    });

    assert.equal(updated.title, "Updated");
    assert.equal(updated.completed, true);
    assert.ok(updated.updatedAt > existing.updatedAt);
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("updates completed without overwriting the title", async () => {
    const acme = await createScope("acme");
    const existing = await insertTodo({ ownerId: acme.ownerId, title: "First" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    const { todo: updated } = await caller.update({
      completed: true,
      id: existing.id,
      ...acme.scope,
    });

    assert.equal(updated.completed, true);
    assert.equal(updated.title, "First");
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("deletes the todo and leaves the owner's others", async () => {
    const acme = await createScope("acme");
    const { ownerId } = acme;
    const doomed = await insertTodo({ ownerId, title: "Doomed" });
    const kept = await insertTodo({ ownerId, title: "Kept" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    assert.deepEqual(await caller.delete({ id: doomed.id, ...acme.scope }), { todo: doomed });
    assert.deepEqual(await storedTodos(), [kept]);
  });

  test("reports NOT_FOUND for a todo that does not exist", async () => {
    const acme = await createScope("acme");
    const caller = createRouterClient(todoRouter, { context: acme.context });
    const id = randomUUID();

    await assert.rejects(caller.update({ id, ...acme.scope, title: "Missing" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id, ...acme.scope }), { code: "NOT_FOUND" });
  });

  test("reports NOT_FOUND for another owner's todo, and leaves it untouched", async () => {
    const acme = await createScope("acme");
    const globex = await createScope("globex");
    const theirs = await insertTodo({ ownerId: globex.ownerId, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });

    await assert.rejects(caller.update({ id: theirs.id, ...acme.scope, title: "Mine" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id: theirs.id, ...acme.scope }), { code: "NOT_FOUND" });

    assert.deepEqual(await storedTodos(), [theirs]);
  });

  // if: organizations
  test("refuses every procedure to a caller outside the organization", async () => {
    const acme = await createScope("acme");
    const globex = await createScope("globex");
    const theirs = await insertTodo({ ownerId: globex.ownerId, title: "Theirs" });
    const caller = createRouterClient(todoRouter, { context: acme.context });
    const refused = { code: "FORBIDDEN" };

    await assert.rejects(caller.list({ slug: "globex" }), refused);
    await assert.rejects(caller.create({ slug: "globex", title: "Mine" }), refused);
    await assert.rejects(caller.update({ id: theirs.id, slug: "globex", title: "Mine" }), refused);
    await assert.rejects(caller.delete({ id: theirs.id, slug: "globex" }), refused);

    assert.deepEqual(await storedTodos(), [theirs]);
  });
  // end: organizations
});
