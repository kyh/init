import { randomUUID } from "node:crypto";
import { db } from "@repo/db/drizzle-client";

import type { Session } from "../auth/auth.ts";

const MINUTE_MS = 60_000;

const isBanned = ({ banExpires, banned }: { banExpires: Date | null; banned: boolean | null }) =>
  banned === true && (banExpires === null || banExpires > new Date());

/**
 * The session a connected app's call runs under, or null once the person disconnected it, is banned
 * or is gone. An access token is good until it expires whatever happens here meanwhile, so every
 * call asks. The session is made up for the one call and stored nowhere: it has no active
 * organization, and nothing can sign in with its token.
 */
export const appSession = async (app: { clientId: string; userId: string }) => {
  const consent = await db.query.oauthConsent.findFirst({
    where: app,
    with: { user: true },
  });

  const user = consent?.user;

  if (!user || isBanned(user)) {
    return null;
  }

  const now = new Date();

  return {
    session: {
      activeOrganizationId: null,
      createdAt: now,
      expiresAt: new Date(now.getTime() + MINUTE_MS),
      id: randomUUID(),
      token: randomUUID(),
      updatedAt: now,
      userId: user.id,
    },
    user,
  } satisfies Session;
};
