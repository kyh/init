import { ORPCError } from "@orpc/server";

import { asCaller } from "../auth/as-caller.ts";
import { getAuth } from "../auth/auth.ts";
import { limitCalls } from "../limit-calls.ts";
import { os, requireSession } from "../orpc.ts";
import { requireScope } from "../scope.ts";

const authed = os.invitation.use(requireSession);

export const invitationRouter = {
  accept: authed.accept.handler(async ({ context, input }) => {
    const { member } = await asCaller(
      context.session,
      async () =>
        await getAuth().api.acceptInvitation({
          body: { invitationId: input.invitationId },
          headers: new Headers(),
        }),
    );

    return { member };
  }),
  cancel: authed.cancel.use(requireScope).handler(async ({ context, input }) => {
    const invitation = await context.db.query.invitation.findFirst({
      where: {
        id: input.invitationId,
        organizationId: context.organization.id,
        status: "pending",
      },
    });

    if (!invitation) {
      throw new ORPCError("NOT_FOUND", { message: "Invitation not found" });
    }

    await asCaller(
      context.session,
      async () =>
        await getAuth().api.cancelInvitation({
          body: { invitationId: invitation.id },
          headers: new Headers(),
        }),
    );

    return { invitation: { ...invitation, status: "canceled" } };
  }),
  create: authed.create
    .use(requireScope)
    .use(limitCalls("invitation.create"))
    .handler(async ({ context, input }) => {
      const invitation = await asCaller(
        context.session,
        async () =>
          await getAuth().api.createInvitation({
            body: {
              email: input.email,
              organizationId: context.organization.id,
              role: input.role,
            },
            headers: new Headers(),
          }),
      );

      return { invitation };
    }),
  decline: authed.decline.handler(async ({ context, input }) => {
    const { invitation } = await asCaller(
      context.session,
      async () =>
        await getAuth().api.rejectInvitation({
          body: { invitationId: input.invitationId },
          headers: new Headers(),
        }),
    );

    if (!invitation) {
      throw new ORPCError("NOT_FOUND", { message: "Invitation not found" });
    }

    return { invitation };
  }),
  list: authed.list.handler(async ({ context }) => {
    const { user } = context.session;

    // WARNING: an email nobody proved is theirs must not open another person's invitations.
    if (!user.emailVerified) {
      return { invitations: [] };
    }

    const invitations = await context.db.query.invitation.findMany({
      orderBy: { createdAt: "desc" },
      where: {
        email: user.email.toLowerCase(),
        expiresAt: { gt: new Date() },
        status: "pending",
      },
      with: {
        organization: { columns: { id: true, name: true, slug: true } },
        user: { columns: { email: true } },
      },
    });

    return {
      invitations: invitations.flatMap(({ organization, user: inviter, ...invitation }) =>
        organization && inviter
          ? [{ ...invitation, inviterEmail: inviter.email, organization }]
          : [],
      ),
    };
  }),
};
