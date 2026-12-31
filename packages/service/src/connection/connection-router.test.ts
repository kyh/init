import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import {
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  user,
} from "@repo/db/drizzle-schema-auth";
import { eq } from "drizzle-orm";

import { organizationRouter } from "../organization/organization-router.ts";
import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createOwner } from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { appSession } from "./app-session.ts";
import { connectionRouter } from "./connection-router.ts";

type Context = Awaited<ReturnType<typeof createSignedInContext>>;

const APP = { clientId: "app", name: "Some app" };

const registerApp = async () => {
  await db.insert(oauthClient).values({ ...APP, id: randomUUID(), redirectUris: [] });
};

const connect = async ({ session }: Context) => {
  const grant = { clientId: APP.clientId, scopes: ["openid"], userId: session.user.id };

  await db.insert(oauthConsent).values({ ...grant, createdAt: new Date(), id: randomUUID() });
  await db.insert(oauthRefreshToken).values({ ...grant, id: randomUUID(), token: randomUUID() });
  await db.insert(oauthAccessToken).values({ ...grant, id: randomUUID(), token: randomUUID() });
};

const callerOf = (context: Context) => createRouterClient(connectionRouter, { context });

const holdersOf = async (table: typeof oauthAccessToken | typeof oauthRefreshToken) => {
  const tokens = await db.select({ userId: table.userId }).from(table);

  return tokens.map(({ userId }) => userId);
};

const sessionOf = async ({ session }: Context) =>
  await appSession({ clientId: APP.clientId, userId: session.user.id });

describe("connectionRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("a person sees the apps they allowed, and nobody else's", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const grace = await createSignedInContext("grace@example.com");
    await registerApp();
    await connect(ada);

    const { connections } = await callerOf(ada).list();

    assert.deepEqual(
      connections.map(({ clientId, name }) => ({ clientId, name })),
      [APP],
    );
    assert.deepEqual(await callerOf(grace).list(), { connections: [] });
  });

  test("disconnecting an app ends its access at once, for that person alone", async () => {
    const ada = await createSignedInContext("ada@example.com");
    const grace = await createSignedInContext("grace@example.com");
    await registerApp();
    await connect(ada);
    await connect(grace);

    await callerOf(ada).revoke({ clientId: APP.clientId });

    assert.equal(await sessionOf(ada), null);
    assert.deepEqual(await callerOf(ada).list(), { connections: [] });

    assert.deepEqual(await holdersOf(oauthRefreshToken), [grace.session.user.id]);
    assert.deepEqual(await holdersOf(oauthAccessToken), [grace.session.user.id]);

    const kept = await sessionOf(grace);
    assert.equal(kept?.user.email, "grace@example.com");
    await assert.rejects(callerOf(ada).revoke({ clientId: APP.clientId }), { code: "NOT_FOUND" });
  });

  test("a banned person's apps are refused until the ban ends", async () => {
    const ada = await createSignedInContext("ada@example.com");
    await registerApp();
    await connect(ada);

    const ban = async (banExpires: Date | null) => {
      await db
        .update(user)
        .set({ banExpires, banned: true })
        .where(eq(user.id, ada.session.user.id));

      return await sessionOf(ada);
    };

    assert.equal(await ban(null), null);
    assert.equal(await ban(new Date(Date.now() + 60_000)), null);
    assert.notEqual(await ban(new Date(Date.now() - 60_000)), null);
  });

  // if: organizations
  test("an app's session runs the procedures that go through better-auth", async () => {
    const { context } = await createOwner("acme");
    await registerApp();
    await connect(context);

    const app = createRouterClient(organizationRouter, {
      context: { db, session: await sessionOf(context) },
    });

    const { organization } = await app.create({ name: "Beta" });
    const { organizations } = await app.list();

    assert.deepEqual(organizations.map(({ slug }) => slug).toSorted(), ["acme", "beta"]);
    await app.delete({ confirmName: "Beta", organizationId: organization.id });
    await assert.rejects(app.get({ slug: "beta" }), { code: "NOT_FOUND" });
  });
  // end: organizations
});
