import { z } from "zod";

import { organizationInput } from "../organization/organization-schema.ts";

const todoTitleSchema = z.string().trim().min(1, "Title is required").max(255, "Title is too long");

export const todoSchema = z.object({
  completed: z.boolean(),
  createdAt: z.date(),
  description: z.string().nullable(),
  id: z.uuid(),
  organizationId: z.string(),
  title: z.string(),
  updatedAt: z.date(),
});

export const createTodoInput = organizationInput.extend({
  title: todoTitleSchema,
});

export const updateTodoInput = organizationInput
  .extend({
    completed: z.boolean().optional(),
    id: z.uuid(),
    title: todoTitleSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.completed !== undefined, {
    message: "Nothing to update",
    path: ["title"],
  });

export const deleteTodoInput = organizationInput.extend({
  id: z.uuid(),
});
