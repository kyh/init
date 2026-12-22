import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";

import { signInWithCode } from "./auth/sign-in-code.ts";

const DEV_EMAIL = "dev@init.local";
const DEV_NAME = "Dev User";

const seed = async () => {
  const existing = await db.query.user.findFirst({ where: { email: DEV_EMAIL } });

  let userId: string;

  if (existing) {
    userId = existing.id;
    console.log(`  ✓ user ${DEV_EMAIL} already exists`);
  } else {
    const { user } = await signInWithCode(DEV_EMAIL, DEV_NAME);

    userId = user.id;
    console.log(`  ✓ created ${DEV_EMAIL} (sign in with a code: pnpm sign-in-code)`);
  }

  const membership = await db.query.member.findFirst({ where: { userId } });

  if (!membership) {
    throw new Error("dev user has no organization — the signup hook did not run");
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
      description: "Drive the real UI in Chromium and keep the screenshots: pnpm prove todos.",
      organizationId,
      title: "Prove a flow with pnpm prove",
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
