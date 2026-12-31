import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { contract } from "@repo/contract";
import { implement, ORPCError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { createConsola } from "consola";
import { z } from "zod";

import { RPC_PATH } from "./api-link.ts";
import { run } from "./commands.ts";
import { credentialsPath, readHeld, writeHeld } from "./credentials.ts";

const SITE = "http://localhost:3000";
const BEARER = "session-token";
const EMAIL = "kai@example.test";
const USER_AGENT = "init-command/0.1.0 (Linux)";

// if: organizations
const SCOPE = ["--slug", "acme"];
// else: const SCOPE: string[] = [];
// end: organizations

const TODO = {
  completed: false,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  description: null,
  id: "6f1c0d2e-6a4b-4f7e-9a51-2c8d3b7e4f10",
  ownerId: "org-1",
  title: "Ship the command",
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const os = implement(contract).$context<{ bearer: string | null }>();

const todoList = os.todo.list.handler(({ context }) => {
  if (context.bearer !== BEARER) {
    throw new ORPCError("UNAUTHORIZED", { message: "No signed-in session" });
  }

  return { todos: [TODO] };
});

const rpc = new RPCHandler({ todo: { list: todoList } });

type Route = (request: Request) => Response | Promise<Response>;

const ASKED = {
  device_code: "device-1",
  expires_in: 600,
  interval: 5,
  user_code: "ABCDEFGH",
  verification_uri: `${SITE}/auth/device`,
  verification_uri_complete: `${SITE}/auth/device?user_code=ABCDEFGH`,
};

const sessionOf: Route = (request) =>
  Response.json(
    request.headers.get("authorization") === `Bearer ${BEARER}` ? { user: { email: EMAIL } } : null,
  );

const site = (routes: Readonly<Record<string, Route>>) => async (request: Request) => {
  const url = new URL(request.url);
  assert.strictEqual(url.origin, SITE);
  assert.strictEqual(request.headers.get("user-agent"), USER_AGENT);

  if (url.pathname.startsWith(`${RPC_PATH}/`)) {
    const bearer = request.headers.get("authorization")?.replace(/^Bearer /u, "") ?? null;
    const { response } = await rpc.handle(request, { context: { bearer }, prefix: RPC_PATH });

    return response ?? new Response(null, { status: 404 });
  }

  const route = routes[`${request.method} ${url.pathname}`];

  return route === undefined ? new Response(null, { status: 404 }) : await route(request);
};

const harness = async (routes: Readonly<Record<string, Route>> = {}) => {
  const env = { XDG_CONFIG_HOME: await mkdtemp(path.join(tmpdir(), "init-cli-")) };
  const handle = site({ "GET /api/auth/get-session": sessionOf, ...routes });
  const out: string[] = [];
  const said: string[] = [];
  const opened: string[] = [];
  const waited: number[] = [];

  const say = createConsola({
    level: 5,
    reporters: [
      {
        log: ({ args }) => {
          said.push(args.map(String).join(" "));
        },
      },
    ],
  });

  const call = async (...argv: string[]) =>
    await run(
      {
        env,
        fetch: async (input, init) => await handle(new Request(input, init)),
        open: (url) => {
          opened.push(url.href);
        },
        out: (text) => {
          out.push(text);
        },
        say,
        userAgent: USER_AGENT,
        wait: async (ms) => {
          waited.push(ms);
          await Promise.resolve();
        },
      },
      argv,
    );

  const signedIn = async (bearer = BEARER) => {
    await writeHeld(credentialsPath(env), { bearer, email: EMAIL, site: SITE });
  };

  return { call, env, opened, out, said, signedIn, waited };
};

describe("signing in", () => {
  it("shows the code, opens the approve page, waits for the person and keeps the sign-in", async () => {
    const polls: string[] = [];

    const { call, env, opened, out, said, waited } = await harness({
      "POST /api/auth/device/code": async (request) => {
        const form = new URLSearchParams(await request.text());
        assert.strictEqual(form.get("client_id"), "init-command");

        return Response.json(ASKED);
      },
      "POST /api/auth/device/token": async (request) => {
        polls.push(await request.text());

        return polls.length < 3
          ? Response.json(
              { error: polls.length === 1 ? "authorization_pending" : "slow_down" },
              { status: 400 },
            )
          : Response.json({ access_token: BEARER, token_type: "Bearer" });
      },
    });

    assert.strictEqual(await call("sign-in", "--site", SITE, "--json"), 0);
    assert.ok(said.join("\n").includes("ABCD-EFGH"));
    assert.deepStrictEqual(opened, [ASKED.verification_uri_complete]);
    assert.deepStrictEqual(waited, [5000, 5000, 10_000]);
    assert.deepStrictEqual(JSON.parse(out.join("\n")), { email: EMAIL, site: SITE });
    assert.deepStrictEqual(await readHeld(credentialsPath(env)), {
      bearer: BEARER,
      email: EMAIL,
      site: SITE,
    });
  });

  it("stops when the person turns it down, keeping nothing", async () => {
    const { call, env, said } = await harness({
      "POST /api/auth/device/code": () => Response.json(ASKED),
      "POST /api/auth/device/token": () =>
        Response.json({ error: "access_denied" }, { status: 400 }),
    });

    assert.strictEqual(await call("sign-in", "--site", SITE), 1);
    assert.ok(said.join("\n").includes("turned down"));
    assert.strictEqual(await readHeld(credentialsPath(env)), null);
  });

  it("slows down when the site limits its polls", async () => {
    let polls = 0;

    const { call, waited } = await harness({
      "POST /api/auth/device/code": () => Response.json(ASKED),
      "POST /api/auth/device/token": () => {
        polls += 1;

        return polls === 1
          ? new Response(null, { status: 429 })
          : Response.json({ access_token: BEARER, token_type: "Bearer" });
      },
    });

    assert.strictEqual(await call("sign-in", "--site", SITE), 0);
    assert.deepStrictEqual(waited, [5000, 10_000]);
  });

  it("keeps nothing when the site doesn't take the bearer it granted", async () => {
    const { call, env, said } = await harness({
      "GET /api/auth/get-session": () => Response.json(null),
      "POST /api/auth/device/code": () => Response.json(ASKED),
      "POST /api/auth/device/token": () =>
        Response.json({ access_token: BEARER, token_type: "Bearer" }),
    });

    assert.strictEqual(await call("sign-in", "--site", SITE), 1);
    assert.ok(said.join("\n").includes("doesn't take the sign-in"));
    assert.strictEqual(await readHeld(credentialsPath(env)), null);
  });

  it("keeps the sign-in when the site can't say whose it is yet", async () => {
    const { call, env, said } = await harness({
      "GET /api/auth/get-session": () => new Response(null, { status: 503 }),
      "POST /api/auth/device/code": () => Response.json(ASKED),
      "POST /api/auth/device/token": () =>
        Response.json({ access_token: BEARER, token_type: "Bearer" }),
    });

    assert.strictEqual(await call("sign-in", "--site", SITE), 0);
    assert.ok(said.join("\n").includes("whoami"));
    const held = await readHeld(credentialsPath(env));
    assert.strictEqual(held?.bearer, BEARER);
  });
});

describe("signing out", () => {
  it("ends the sign-in on the site and forgets it here", async () => {
    const ended: (string | null)[] = [];

    const { call, env, said, signedIn } = await harness({
      "POST /api/auth/sign-out": (request) => {
        ended.push(request.headers.get("authorization"));

        return Response.json({ success: true });
      },
    });

    await signedIn();
    assert.strictEqual(await call("sign-out"), 0);
    assert.deepStrictEqual(ended, [`Bearer ${BEARER}`]);
    assert.ok(!said.join("\n").includes("only this computer"));
    assert.strictEqual(await readHeld(credentialsPath(env)), null);
  });

  it("says only this computer forgets when the site refuses to end it", async () => {
    const { call, env, said, signedIn } = await harness({
      "POST /api/auth/sign-out": () => new Response(null, { status: 500 }),
    });

    await signedIn();
    assert.strictEqual(await call("sign-out"), 0);
    assert.ok(said.join("\n").includes("only this computer"));
    assert.strictEqual(await readHeld(credentialsPath(env)), null);
  });
});

describe("the contract's procedures as commands", () => {
  it("lists one command per procedure with a summary, named by its path", async () => {
    const { call, out } = await harness();

    assert.strictEqual(await call("tools", "--json"), 0);
    const listed = z.array(z.object({ name: z.string() })).parse(JSON.parse(out.join("\n")));
    const names = new Set(listed.map(({ name }) => name));
    assert.ok(names.has("todo-list"));
    assert.ok(names.has("todo-create"));
  });

  it("calls a procedure with the bearer, one flag per argument, and prints the answer", async () => {
    const { call, out, signedIn } = await harness();
    await signedIn();

    assert.strictEqual(await call("todo-list", ...SCOPE, "--field", "todos[0].title"), 0);
    assert.deepStrictEqual(out, ["Ship the command"]);
  });

  it("refuses input the procedure's schema refuses, before calling", async () => {
    const { call, said, signedIn } = await harness();
    await signedIn();

    assert.strictEqual(await call("todo-delete", ...SCOPE, "--id", "1"), 2);
    assert.ok(said.join("\n").includes("Invalid UUID"));
  });

  it("refuses a flag or a word that nothing reads, before calling", async () => {
    const { call, said, signedIn } = await harness();
    await signedIn();

    assert.strictEqual(await call("todo-list", ...SCOPE, "--bogus", "1"), 2);
    assert.strictEqual(await call("whoami", "please"), 2);
    assert.ok(said.join("\n").includes("--bogus"));
    assert.ok(said.join("\n").includes("please"));
  });

  it("says to sign in when nothing is kept, or the site no longer takes the sign-in", async () => {
    const { call, said, signedIn } = await harness();

    assert.strictEqual(await call("todo-list", ...SCOPE), 2);
    await signedIn("revoked");
    assert.strictEqual(await call("todo-list", ...SCOPE), 2);
    assert.strictEqual(said.filter((line) => line.includes("init-cli sign-in")).length, 2);
  });
});
