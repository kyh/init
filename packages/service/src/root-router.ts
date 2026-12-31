import { accountRouter } from "./account/account-router.ts";
import { billingRouter } from "./billing/billing-router.ts";
import { connectionRouter } from "./connection/connection-router.ts";
import { invitationRouter } from "./invitation/invitation-router.ts";
import { memberRouter } from "./member/member-router.ts";
import { os } from "./orpc.ts";
import { organizationRouter } from "./organization/organization-router.ts";
import { todoRouter } from "./todo/todo-router.ts";
import { waitlistRouter } from "./waitlist/waitlist-router.ts";

/** `os.router` fails to compile if any contract procedure is missing or mistyped. */
export const appRouter = os.router({
  account: accountRouter,
  billing: billingRouter, // if: billing
  connection: connectionRouter, // if: mcp
  invitation: invitationRouter, // if: organizations
  member: memberRouter, // if: organizations
  organization: organizationRouter, // if: organizations
  todo: todoRouter,
  waitlist: waitlistRouter, // if: marketing
});
