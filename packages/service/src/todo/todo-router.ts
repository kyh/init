import { todo } from "@repo/db/drizzle-schema";
import { ORPCError } from "@orpc/server";
import { and, eq } from "drizzle-orm";

import { os, requireSession } from "../orpc.ts";
import { requireScope } from "../scope.ts";

const authed = os.todo.use(requireSession);

export const todoRouter = {
  create: authed.create.use(requireScope).handler(async ({ context, input }) => {
    const [createdTodo] = await context.db
      .insert(todo)
      .values({
        ownerId: context.scope.id,
        title: input.title,
      })
      .returning();

    if (!createdTodo) {
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Todo was not created" });
    }

    return { todo: createdTodo };
  }),
  delete: authed.delete.use(requireScope).handler(async ({ context, input }) => {
    const [deletedTodo] = await context.db
      .delete(todo)
      .where(and(eq(todo.id, input.id), eq(todo.ownerId, context.scope.id)))
      .returning();

    if (!deletedTodo) {
      throw new ORPCError("NOT_FOUND", { message: "Todo not found" });
    }

    return { todo: deletedTodo };
  }),
  list: authed.list.use(requireScope).handler(async ({ context }) => {
    const todos = await context.db.query.todo.findMany({
      orderBy: { createdAt: "desc" },
      where: { ownerId: context.scope.id },
    });

    return { todos };
  }),
  update: authed.update.use(requireScope).handler(async ({ context, input }) => {
    const [updatedTodo] = await context.db
      .update(todo)
      .set({ completed: input.completed, title: input.title })
      .where(and(eq(todo.id, input.id), eq(todo.ownerId, context.scope.id)))
      .returning();

    if (!updatedTodo) {
      throw new ORPCError("NOT_FOUND", { message: "Todo not found" });
    }

    return { todo: updatedTodo };
  }),
};
