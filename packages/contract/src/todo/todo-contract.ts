import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { organizationBase } from "../base.ts";
import { organizationInput } from "../organization/organization-schema.ts";
import { createTodoInput, deleteTodoInput, todoSchema, updateTodoInput } from "./todo-schema.ts";

export const todoContract = {
  create: organizationBase
    .meta(
      openapi({
        description:
          "Creates an incomplete todo in the organization named by `organizationId` or `slug`. The title is trimmed and must be 1-255 characters.",
        summary: "Create a todo",
        tags: ["Todo"],
      }),
    )
    .input(createTodoInput)
    .output(z.object({ todo: todoSchema })),
  delete: organizationBase
    .meta(
      openapi({
        description:
          "Permanently deletes a todo by `id` and returns the deleted row. Answers NOT_FOUND if no todo with that id belongs to the organization.",
        summary: "Delete a todo",
        tags: ["Todo"],
      }),
    )
    .input(deleteTodoInput)
    .output(z.object({ todo: todoSchema })),
  list: organizationBase
    .meta(
      openapi({
        description:
          "Lists every todo in the organization named by `organizationId` or `slug`, newest first.",
        summary: "List todos",
        tags: ["Todo"],
      }),
    )
    .input(organizationInput)
    .output(z.object({ todos: z.array(todoSchema) })),
  update: organizationBase
    .meta(
      openapi({
        description:
          "Changes a todo's `title`, `completed`, or both; fields left out keep their value, and at least one is required. Answers NOT_FOUND if no todo with that id belongs to the organization.",
        summary: "Update a todo",
        tags: ["Todo"],
      }),
    )
    .input(updateTodoInput)
    .output(z.object({ todo: todoSchema })),
};
