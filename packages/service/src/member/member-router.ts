import { ORPCError } from "@orpc/server";

import { asCaller } from "../auth/as-caller.ts";
import { getAuth } from "../auth/auth.ts";
import { os, requireSession } from "../orpc.ts";
import { requireScope } from "../scope.ts";
import type { ORPCContext } from "../orpc.ts";

const authed = os.member.use(requireSession);

const requireMember = async (
  { db, organization }: Pick<ORPCContext, "db"> & { organization: { id: string } },
  memberId: string,
) => {
  const found = await db.query.member.findFirst({
    where: { id: memberId, organizationId: organization.id },
  });

  if (!found) {
    throw new ORPCError("NOT_FOUND", { message: "Member not found" });
  }

  return found;
};

export const memberRouter = {
  remove: authed.remove.use(requireScope).handler(async ({ context, input }) => {
    const member = await requireMember(context, input.memberId);

    await asCaller(
      context.session,
      async () =>
        await getAuth().api.removeMember({
          body: { memberIdOrEmail: member.id, organizationId: context.organization.id },
          headers: new Headers(),
        }),
    );

    return { member };
  }),
  update: authed.update.use(requireScope).handler(async ({ context, input }) => {
    const member = await requireMember(context, input.memberId);

    await asCaller(
      context.session,
      async () =>
        await getAuth().api.updateMemberRole({
          body: {
            memberId: member.id,
            organizationId: context.organization.id,
            role: input.role,
          },
          headers: new Headers(),
        }),
    );

    return { member: { ...member, role: input.role } };
  }),
};
