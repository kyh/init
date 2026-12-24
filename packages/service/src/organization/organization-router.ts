import { authMetadataSchema } from "../auth/auth-schema.ts";
import { os, requireOrganization, requireSession } from "../orpc.ts";

const authed = os.organization.use(requireSession);

export const organizationRouter = {
  get: authed.get.use(requireOrganization).handler(async ({ context }) => {
    const { organization, membership: currentUserMember } = context;

    const [members, invitations] = await Promise.all([
      context.db.query.member.findMany({
        where: { organizationId: organization.id },
        with: {
          user: { columns: { email: true, id: true, image: true, name: true } },
        },
      }),
      context.db.query.invitation.findMany({
        where: { organizationId: organization.id, status: { ne: "canceled" } },
      }),
    ]);

    return {
      currentUserMember,
      invitations,
      members,
      organization,
      organizationMetadata: authMetadataSchema.parse(organization.metadata ?? "{}"),
    };
  }),
  list: authed.list.handler(async ({ context }) => ({
    organizations: await context.db.query.organization.findMany({
      orderBy: { createdAt: "asc" },
      where: { members: { userId: context.session.user.id } },
    }),
  })),
};
