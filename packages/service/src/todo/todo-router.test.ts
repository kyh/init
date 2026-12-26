import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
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
    await assert.rejects(caller.create({ title: "  " }), { code: "BAD_REQUEST" });
  });

  test("rejects an update that changes nothing", async () => {
    await assert.rejects(caller.update({ id: randomUUID() }), {
      code: "BAD_REQUEST",
    });
  });

  test("rejects an id that is not a UUID", async () => {
    await assert.rejects(caller.delete({ id: "1" }), { code: "BAD_REQUEST" });
  });
});

describe("todoRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("lists only the caller's todos, newest first", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const grace = await createSignedInContext("grace@example.com");
    const userId = ada.session.user.id;
    await insertTodo({ createdAt: new Date("2024-01-02"), title: "Second", userId });
    await insertTodo({ createdAt: new Date("2024-01-03"), title: "Third", userId });
    await insertTodo({ createdAt: new Date("2024-01-01"), title: "First", userId });
    await insertTodo({ title: "Theirs", userId: grace.session.user.id });
    const caller = createRouterClient(todoRouter, { context: ada });

    const { todos } = await caller.list();

    assert.deepEqual(
      todos.map((item) => item.title),
      ["Third", "Second", "First"],
    );
  });

  test("creates a trimmed todo that belongs to the caller", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const caller = createRouterClient(todoRouter, { context: ada });

    const { todo: created } = await caller.create({ title: " First " });

    assert.equal(created.title, "First");
    assert.equal(created.completed, false);
    assert.equal(created.userId, ada.session.user.id);
    assert.deepEqual(await storedTodos(), [created]);
  });

  test("writes nothing when the input is rejected", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const existing = await insertTodo({ title: "First", userId: ada.session.user.id });
    const caller = createRouterClient(todoRouter, { context: ada });

    await assert.rejects(caller.create({ title: "  " }), { code: "BAD_REQUEST" });
    await assert.rejects(caller.update({ id: existing.id }), { code: "BAD_REQUEST" });

    assert.deepEqual(await storedTodos(), [existing]);
  });

  test("updates a title without overwriting completed, and stamps updatedAt", async () => {
    const ada = await createSignedInContext("ada@example.com");

    const existing = await insertTodo({
      completed: true,
      userId: ada.session.user.id,
      title: "First",
      updatedAt: new Date("2024-01-01"),
    });

    const caller = createRouterClient(todoRouter, { context: ada });

    const { todo: updated } = await caller.update({
      id: existing.id,
      title: " Updated ",
    });

    assert.equal(updated.title, "Updated");
    assert.equal(updated.completed, true);
    assert.ok(updated.updatedAt > existing.updatedAt);
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("updates completed without overwriting the title", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const existing = await insertTodo({ title: "First", userId: ada.session.user.id });
    const caller = createRouterClient(todoRouter, { context: ada });

    const { todo: updated } = await caller.update({
      completed: true,
      id: existing.id,
    });

    assert.equal(updated.completed, true);
    assert.equal(updated.title, "First");
    assert.deepEqual(await storedTodos(), [updated]);
  });

  test("deletes the todo and leaves the caller's others", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const userId = ada.session.user.id;
    const doomed = await insertTodo({ title: "Doomed", userId });
    const kept = await insertTodo({ title: "Kept", userId });
    const caller = createRouterClient(todoRouter, { context: ada });

    assert.deepEqual(await caller.delete({ id: doomed.id }), { todo: doomed });
    assert.deepEqual(await storedTodos(), [kept]);
  });

  test("reports NOT_FOUND for a todo that does not exist", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const caller = createRouterClient(todoRouter, { context: ada });
    const id = randomUUID();

    await assert.rejects(caller.update({ id, title: "Missing" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id }), { code: "NOT_FOUND" });
  });

  test("reports NOT_FOUND for another person's todo, and leaves it untouched", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const grace = await createSignedInContext("grace@example.com");
    const theirs = await insertTodo({ title: "Theirs", userId: grace.session.user.id });
    const caller = createRouterClient(todoRouter, { context: ada });

    await assert.rejects(caller.update({ id: theirs.id, title: "Mine" }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(caller.delete({ id: theirs.id }), { code: "NOT_FOUND" });

    assert.deepEqual(await storedTodos(), [theirs]);
  });

  test("refuses every procedure to a caller with no session, before reading the input", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const existing = await insertTodo({ title: "First", userId: ada.session.user.id });
    const caller = createRouterClient(todoRouter, { context: { db, session: null } });
    const refused = { code: "UNAUTHORIZED" };

    await assert.rejects(caller.list(), refused);
    await assert.rejects(caller.create({ title: "  " }), refused);
    await assert.rejects(caller.update({ id: existing.id, title: "Mine" }), refused);
    await assert.rejects(caller.delete({ id: "1" }), refused);

    assert.deepEqual(await storedTodos(), [existing]);
  });
});
