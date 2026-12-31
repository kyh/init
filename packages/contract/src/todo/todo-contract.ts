import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { scopedBase, scopeInput } from "../scope.ts";
import { createTodoInput, deleteTodoInput, todoSchema, updateTodoInput } from "./todo-schema.ts";

export const todoContract = {
  create: scopedBase
    .meta(
      openapi({
        description:
          "Creates an incomplete todo. The title is trimmed and must be 1-255 characters.",
        summary: "Create a todo",
        tags: ["Todo"],
      }),
    )
    .input(createTodoInput)
    .output(z.object({ todo: todoSchema })),
  delete: scopedBase
    .meta(
      openapi({
        description:
          "Permanently deletes a todo by `id` and returns the deleted row. Answers NOT_FOUND if there is no todo with that id.",
        summary: "Delete a todo",
        tags: ["Todo"],
      }),
    )
    .input(deleteTodoInput)
    .output(z.object({ todo: todoSchema })),
  list: scopedBase
    .meta(
      openapi({
        description: "Lists every todo, newest first.",
        summary: "List todos",
        tags: ["Todo"],
      }),
    )
    .input(scopeInput)
    .output(z.object({ todos: z.array(todoSchema) })),
  update: scopedBase
    .meta(
      openapi({
        description:
          "Changes a todo's `title`, `completed`, or both; fields left out keep their value, and at least one is required. Answers NOT_FOUND if there is no todo with that id.",
        summary: "Update a todo",
        tags: ["Todo"],
      }),
    )
    .input(updateTodoInput)
    .output(z.object({ todo: todoSchema })),
};
