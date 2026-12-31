import { index, snakeCase } from "drizzle-orm/pg-core";

import { organization, user } from "./drizzle-schema-auth.ts";

const pgTable = snakeCase.table;

// if: organizations
const owner = organization;
// else: const owner = user;
// end: organizations

// if: marketing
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
// end: marketing

export const todo = pgTable.withRLS(
  "todo",
  (t) => ({
    completed: t.boolean().notNull().default(false),
    createdAt: t.timestamp({ withTimezone: true }).notNull().defaultNow(),
    description: t.text(),
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    ownerId: t
      .text()
      .notNull()
      .references(() => owner.id, { onDelete: "cascade" }),
    title: t.text().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  }),
  (table) => [index("todo_owner_id_idx").on(table.ownerId)],
);
