import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { signInWithCode } from "./auth/sign-in-code.ts";

const DEV_EMAIL = "dev@init.local";
const DEV_NAME = "Dev User";

const findMembership = async () =>
  await db.query.member.findFirst({ where: { user: { email: DEV_EMAIL } } });

const seed = async () => {
  const existing = await findMembership();

  if (existing) {
    console.log(`  ✓ user ${DEV_EMAIL} already exists`);
  } else {
    await signInWithCode(DEV_EMAIL, DEV_NAME);
    console.log(`  ✓ ${DEV_EMAIL} is ready (sign in with a code: pnpm sign-in-code)`);
  }

  const membership = existing ?? (await findMembership());

  if (!membership) {
    throw new Error("dev user has no organization — the session hook did not run");
  }

  const { organizationId } = membership;

  const existingTodo = await db.query.todo.findFirst({ where: { organizationId } });

  if (existingTodo) {
    console.log("  ✓ sample todos already present");

    return;
  }

  await db.insert(todo).values([
    {
      completed: true,
      description: "The agent quickstart lives there.",
      organizationId,
      title: "Read AGENTS.md",
    },
    {
      description: "Typecheck, lint, format, and test in one gate.",
      organizationId,
      title: "Run pnpm verify",
    },
    {
      description: "Drive the real UI in Chromium and keep the screenshots: pnpm e2e todos.",
      organizationId,
      title: "Test a flow with pnpm e2e",
    },
  ]);
  console.log("  ✓ inserted sample todos");
};

try {
  await seed();
  process.exit(0);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
