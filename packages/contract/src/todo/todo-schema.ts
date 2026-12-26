import { z } from "zod";

const todoTitleSchema = z.string().trim().min(1, "Title is required").max(255, "Title is too long");

export const todoSchema = z.object({
  completed: z.boolean(),
  createdAt: z.date(),
  description: z.string().nullable(),
  id: z.uuid(),
  title: z.string(),
  updatedAt: z.date(),
  userId: z.string(),
});

export const createTodoInput = z.object({
  title: todoTitleSchema,
});

export const updateTodoInput = z
  .object({
    completed: z.boolean().optional(),
    id: z.uuid(),
    title: todoTitleSchema.optional(),
  })
  .refine((data) => data.title !== undefined || data.completed !== undefined, {
    error: "Nothing to update",
    path: ["title"],
  });

export const deleteTodoInput = z.object({
  id: z.uuid(),
});
