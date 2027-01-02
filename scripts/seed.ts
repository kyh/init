import { db } from "@repo/db/drizzle-client";
import { todo } from "@repo/db/drizzle-schema";
import { signInWithCode } from "@repo/service/auth/sign-in-code";

const DEV_EMAIL = "dev@init.local";
const DEV_NAME = "Dev User";

const findOwnerId = async () => {
  // if: organizations
  const owner = await db.query.organization.findFirst({
    where: { members: { user: { email: DEV_EMAIL } } },
  });
  // else: const owner = await db.query.user.findFirst({ where: { email: DEV_EMAIL } });
  // end: organizations

  return owner?.id;
};

const seed = async () => {
  const existing = await findOwnerId();

  if (existing === undefined) {
    await signInWithCode(DEV_EMAIL, DEV_NAME);
    console.log(`  ✓ ${DEV_EMAIL} is ready (the dev server prints its sign-in code)`);
  } else {
    console.log(`  ✓ user ${DEV_EMAIL} already exists`);
  }

  const ownerId = existing ?? (await findOwnerId());

  if (ownerId === undefined) {
    throw new Error("signing in left the dev user nothing to own todos");
  }

  const existingTodo = await db.query.todo.findFirst({ where: { ownerId } });

  if (existingTodo) {
    console.log("  ✓ sample todos already present");

    return;
  }

  await db.insert(todo).values([
    {
      completed: true,
      description: "The agent quickstart lives there.",
      ownerId,
      title: "Read AGENTS.md",
    },
    {
      description: "Typecheck, lint, format, and test in one gate.",
      ownerId,
      title: "Run pnpm verify",
    },
    {
      description: "Drive the real UI in Chromium and keep the screenshots: pnpm e2e todos.",
      ownerId,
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
