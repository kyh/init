import { ORPCError } from "@orpc/server";
import { FALLBACK_ORGANIZATION_SLUG, slugify } from "@repo/permissions/slug";

import { asCaller } from "../auth/as-caller.ts";
import { authMetadataSchema } from "../auth/auth-schema.ts";
import { getAuth } from "../auth/auth.ts";
import { limitCalls } from "../limit-calls.ts";
import { os, requireOrganization, requireSession } from "../orpc.ts";

const authed = os.organization.use(requireSession);

const metadataOf = ({ metadata }: { metadata: string | null }) =>
  authMetadataSchema.parse(metadata ?? "{}");

export const organizationRouter = {
  create: authed.create
    .use(limitCalls("organization.create"))
    .handler(async ({ context, input }) => {
      const created = await asCaller(
        context.session,
        async () =>
          await getAuth().api.createOrganization({
            body: {
              name: input.name,
              slug: input.slug ?? (slugify(input.name) || FALLBACK_ORGANIZATION_SLUG),
            },
            headers: new Headers(),
          }),
      );

      return {
        organization: {
          createdAt: created.createdAt,
          id: created.id,
          logo: created.logo ?? null,
          metadata: null,
          name: created.name,
          slug: created.slug,
        },
      };
    }),
  delete: authed.delete.use(requireOrganization).handler(async ({ context, input }) => {
    const { organization } = context;

    if (metadataOf(organization).personal === true) {
      throw new ORPCError("BAD_REQUEST", {
        message: "A personal organization can't be deleted.",
      });
    }

    if (input.confirmName !== organization.name) {
      throw new ORPCError("BAD_REQUEST", {
        message: "confirmName isn't the organization's exact name, so nothing was deleted.",
      });
    }

    await asCaller(
      context.session,
      async () =>
        await getAuth().api.deleteOrganization({
          body: { organizationId: organization.id },
          headers: new Headers(),
        }),
    );

    return { organization };
  }),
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
      organizationMetadata: metadataOf(organization),
    };
  }),
  leave: authed.leave.use(requireOrganization).handler(async ({ context }) => {
    const { organization } = context;

    await asCaller(
      context.session,
      async () =>
        await getAuth().api.leaveOrganization({
          body: { organizationId: organization.id },
          headers: new Headers(),
        }),
    );

    return { organization };
  }),
  list: authed.list.handler(async ({ context }) => ({
    organizations: await context.db.query.organization.findMany({
      orderBy: { createdAt: "asc" },
      where: { members: { userId: context.session.user.id } },
    }),
  })),
  update: authed.update.use(requireOrganization).handler(async ({ context, input }) => {
    const { organization } = context;

    const updated = await asCaller(
      context.session,
      async () =>
        await getAuth().api.updateOrganization({
          body: {
            data: { name: input.name, slug: input.newSlug },
            organizationId: organization.id,
          },
          headers: new Headers(),
        }),
    );

    return {
      organization: {
        ...organization,
        name: updated?.name ?? organization.name,
        slug: updated?.slug ?? organization.slug,
      },
    };
  }),
};
