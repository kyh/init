import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { signInWithCode } from "./auth/sign-in-code.ts";

const DEV_EMAIL = "dev@init.local";
const DEV_NAME = "Dev User";

const findDevUser = async () => await db.query.user.findFirst({ where: { email: DEV_EMAIL } });

const seed = async () => {
  const existing = await findDevUser();

  if (existing) {
    console.log(`  ✓ user ${DEV_EMAIL} already exists`);
  } else {
    await signInWithCode(DEV_EMAIL, DEV_NAME);
    console.log(`  ✓ ${DEV_EMAIL} is ready (sign in with a code: pnpm sign-in-code)`);
  }

  const devUser = existing ?? (await findDevUser());

  if (!devUser) {
    throw new Error("signing in created no dev user");
  }

  const userId = devUser.id;
  const existingTodo = await db.query.todo.findFirst({ where: { userId } });

  if (existingTodo) {
    console.log("  ✓ sample todos already present");

    return;
  }

  await db.insert(todo).values([
    {
      completed: true,
      description: "The agent quickstart lives there.",
      title: "Read AGENTS.md",
      userId,
    },
    {
      description: "Typecheck, lint, format, and test in one gate.",
      title: "Run pnpm verify",
      userId,
    },
    {
      description: "Drive the real UI in Chromium and keep the screenshots: pnpm e2e todos.",
      title: "Test a flow with pnpm e2e",
      userId,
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
