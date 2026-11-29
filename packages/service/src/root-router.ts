import { os } from "./orpc.ts";
import { organizationRouter } from "./organization/organization-router.ts";
import { todoRouter } from "./todo/todo-router.ts";
import { waitlistRouter } from "./waitlist/waitlist-router.ts";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  organization: organizationRouter,
  todo: todoRouter,
  waitlist: waitlistRouter,
});

export type AppRouter = typeof appRouter;
