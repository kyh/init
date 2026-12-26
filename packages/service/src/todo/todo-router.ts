import { todo } from "@repo/db/drizzle-schema";
import { ORPCError } from "@orpc/server";
import { and, eq } from "drizzle-orm";

import { os, requireSession } from "../orpc.ts";

const authed = os.todo.use(requireSession);

export const todoRouter = {
  create: authed.create.handler(async ({ context, input }) => {
    const [createdTodo] = await context.db
      .insert(todo)
      .values({
        title: input.title,
        userId: context.session.user.id,
      })
      .returning();

    if (!createdTodo) {
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Todo was not created" });
    }

    return { todo: createdTodo };
  }),
  delete: authed.delete.handler(async ({ context, input }) => {
    const [deletedTodo] = await context.db
      .delete(todo)
      .where(and(eq(todo.id, input.id), eq(todo.userId, context.session.user.id)))
      .returning();

    if (!deletedTodo) {
      throw new ORPCError("NOT_FOUND", { message: "Todo not found" });
    }

    return { todo: deletedTodo };
  }),
  list: authed.list.handler(async ({ context }) => {
    const todos = await context.db.query.todo.findMany({
      orderBy: { createdAt: "desc" },
      where: { userId: context.session.user.id },
    });

    return { todos };
  }),
  update: authed.update.handler(async ({ context, input }) => {
    const [updatedTodo] = await context.db
      .update(todo)
      .set({ completed: input.completed, title: input.title })
      .where(and(eq(todo.id, input.id), eq(todo.userId, context.session.user.id)))
      .returning();

    if (!updatedTodo) {
      throw new ORPCError("NOT_FOUND", { message: "Todo not found" });
    }

    return { todo: updatedTodo };
  }),
};
