import { z } from "zod";

import { scopeInput } from "../scope.ts";

const todoTitleSchema = z.string().trim().min(1, "Title is required").max(255, "Title is too long");

export const todoSchema = z.object({
  completed: z.boolean(),
  createdAt: z.date(),
  description: z.string().nullable(),
  id: z.uuid(),
  ownerId: z.string(),
  title: z.string(),
  updatedAt: z.date(),
});

export const createTodoInput = scopeInput.extend({
  title: todoTitleSchema,
});

export const updateTodoInput = scopeInput
  .extend({
    completed: z.boolean().optional(),
    id: z.uuid(),
    title: todoTitleSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.completed !== undefined, {
    error: "Nothing to update",
    path: ["title"],
  });

export const deleteTodoInput = scopeInput.extend({
  id: z.uuid(),
});
