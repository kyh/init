import { index, snakeCase } from "drizzle-orm/pg-core";

import { user } from "./drizzle-schema-auth.ts";

const pgTable = snakeCase.table;

export const waitlist = pgTable.withRLS(
  "waitlist",
  (t) => ({
    email: t.text().notNull().unique(),
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    source: t.text(),
    userId: t.text().references(() => user.id, { onDelete: "set null" }),
  }),
  (table) => [index("waitlist_user_id_idx").on(table.userId)],
);

export const todo = pgTable.withRLS(
  "todo",
  (t) => ({
    completed: t.boolean().notNull().default(false),
    createdAt: t.timestamp({ withTimezone: true }).notNull().defaultNow(),
    description: t.text(),
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    title: t.text().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  }),
  (table) => [index("todo_user_id_idx").on(table.userId)],
);
