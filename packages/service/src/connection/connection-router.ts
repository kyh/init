import { ORPCError } from "@orpc/server";
import { oauthAccessToken, oauthConsent, oauthRefreshToken } from "@repo/db/drizzle-schema-auth";
import { and, eq } from "drizzle-orm";

import { os, requireSession } from "../orpc.ts";

const authed = os.connection.use(requireSession);

export const connectionRouter = {
  list: authed.list.handler(async ({ context }) => {
    const consents = await context.db.query.oauthConsent.findMany({
      columns: { clientId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      where: { userId: context.session.user.id },
      with: { client: { columns: { name: true } } },
    });

    return {
      connections: consents.map(({ client, clientId, createdAt }) => ({
        clientId,
        connectedAt: createdAt,
        name: client?.name ?? null,
      })),
    };
  }),
  revoke: authed.revoke.handler(async ({ context, input: { clientId } }) => {
    const userId = context.session.user.id;

    const revoked = await context.db.transaction(async (tx) => {
      await tx
        .delete(oauthRefreshToken)
        .where(and(eq(oauthRefreshToken.userId, userId), eq(oauthRefreshToken.clientId, clientId)));

      await tx
        .delete(oauthAccessToken)
        .where(and(eq(oauthAccessToken.userId, userId), eq(oauthAccessToken.clientId, clientId)));

      return await tx
        .delete(oauthConsent)
        .where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)))
        .returning({ clientId: oauthConsent.clientId });
    });

    if (revoked.length === 0) {
      throw new ORPCError("NOT_FOUND", { message: "That app isn't connected to your account" });
    }

    return { clientId };
  }),
};
