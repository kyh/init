import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { protectedBase } from "../base.ts";
import { createTodoInput, deleteTodoInput, todoSchema, updateTodoInput } from "./todo-schema.ts";

const ownTodoBase = protectedBase.errors({
  NOT_FOUND: { message: "The caller has no todo with that id" },
});

export const todoContract = {
  create: protectedBase
    .meta(
      openapi({
        description:
          "Creates an incomplete todo for the caller. The title is trimmed and must be 1-255 characters.",
        summary: "Create a todo",
        tags: ["Todo"],
      }),
    )
    .input(createTodoInput)
    .output(z.object({ todo: todoSchema })),
  delete: ownTodoBase
    .meta(
      openapi({
        description:
          "Permanently deletes a todo by `id` and returns the deleted row. Answers NOT_FOUND if the caller has no todo with that id.",
        summary: "Delete a todo",
        tags: ["Todo"],
      }),
    )
    .input(deleteTodoInput)
    .output(z.object({ todo: todoSchema })),
  list: protectedBase
    .meta(
      openapi({
        description: "Lists every todo the caller has, newest first.",
        summary: "List todos",
        tags: ["Todo"],
      }),
    )
    .output(z.object({ todos: z.array(todoSchema) })),
  update: ownTodoBase
    .meta(
      openapi({
        description:
          "Changes a todo's `title`, `completed`, or both; fields left out keep their value, and at least one is required. Answers NOT_FOUND if the caller has no todo with that id.",
        summary: "Update a todo",
        tags: ["Todo"],
      }),
    )
    .input(updateTodoInput)
    .output(z.object({ todo: todoSchema })),
};
