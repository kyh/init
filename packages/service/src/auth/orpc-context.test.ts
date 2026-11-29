import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { signedInSession } from "../test-support/session.fixture.ts";
import { createORPCContext } from "../orpc.ts";
import { getAuth } from "./auth.ts";
import { mintSignInCode } from "./sign-in-code.ts";

describe("createORPCContext", () => {
  test("reuses a supplied session instead of looking it up again", async (t) => {
    const spy = t.mock.method(getAuth().api, "getSession");

    const ctx = await createORPCContext({ headers: new Headers(), session: signedInSession });

    assert.strictEqual(ctx.session, signedInSession);
    assert.strictEqual(spy.mock.callCount(), 0);
  });

  test("treats a supplied null as resolved-and-logged-out, not as absent", async (t) => {
    const spy = t.mock.method(getAuth().api, "getSession");

    const ctx = await createORPCContext({ headers: new Headers(), session: null });

    assert.strictEqual(ctx.session, null);
    assert.strictEqual(spy.mock.callCount(), 0);
  });

  test("resolves to logged out itself when the request carries no session cookie", async () => {
    const ctx = await createORPCContext({ headers: new Headers() });

    assert.strictEqual(ctx.session, null);
  });
});

describe("createORPCContext session lookup", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("resolves the session the request's cookie names", async () => {
    const email = "ada@example.com";

    const signIn = await getAuth().api.signInEmailOTP({
      body: { email, name: "Ada", otp: await mintSignInCode(email) },
      returnHeaders: true,
    });

    const cookie = signIn.headers
      .getSetCookie()
      .map((setCookie) => setCookie.slice(0, setCookie.indexOf(";")))
      .join("; ");

    const ctx = await createORPCContext({ headers: new Headers({ cookie }) });

    assert.equal(ctx.session?.user.email, email);
    assert.equal(ctx.session?.session.token, signIn.response.token);
  });
});
