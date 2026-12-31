import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import * as fc from "fast-check";

import { awaitBearer, BY_CODE, SignInError } from "./device-sign-in.ts";
import type { DeviceAsk, Network } from "./device-sign-in.ts";

const SITE = "http://localhost:3000";
const BEARER = "session-token";

const ANSWERS = [
  "granted",
  "pending",
  "slow_down",
  "rate-limited",
  "access_denied",
  "expired_token",
  "server_error",
  "unknown_code",
  "outage",
  "dropped",
] as const;

type Answer = (typeof ANSWERS)[number];

const responseOf = (answer: Exclude<Answer, "dropped">) => {
  switch (answer) {
    case "granted": {
      return Response.json({ access_token: BEARER });
    }

    case "rate-limited": {
      return new Response(null, { status: 429 });
    }

    case "outage": {
      return new Response("<html>Bad gateway</html>", {
        headers: { "content-type": "text/html" },
        status: 502,
      });
    }

    case "pending":
    case "slow_down":
    case "access_denied":
    case "expired_token":
    case "server_error":
    case "unknown_code": {
      return Response.json(
        { error: answer === "pending" ? "authorization_pending" : answer },
        {
          status: 400,
        },
      );
    }

    default: {
      return answer satisfies never;
    }
  }
};

type Outcome = "granted" | "denied" | "ran-out" | "refused";

const outcomeOfMessage = (message: string) => {
  if (message.includes("turned down")) {
    return "denied" satisfies Outcome;
  }

  return message.includes("ran out")
    ? ("ran-out" satisfies Outcome)
    : ("refused" satisfies Outcome);
};

const scripted = (answers: readonly Answer[]) => {
  const waited: number[] = [];
  let polls = 0;

  const network = {
    fetch: async (input, init) => {
      const request = new Request(input, init);
      assert.equal(new URL(request.url).pathname, "/api/auth/device/token");
      const answer = answers.at(polls) ?? "pending";
      polls += 1;

      if (answer === "dropped") {
        throw new TypeError("fetch failed");
      }

      return await Promise.resolve(responseOf(answer));
    },
    userAgent: "init-command/test",
    wait: async (ms) => {
      waited.push(ms);
      await Promise.resolve();
    },
  } satisfies Network;

  return { network, polls: () => polls, waited };
};

const askOf = (expiresIn: number, interval: number) =>
  ({
    device_code: "device-1",
    expires_in: expiresIn,
    interval,
    user_code: "ABCDEFGH",
    verification_uri: `${SITE}/auth/device`,
    verification_uri_complete: `${SITE}/auth/device?user_code=ABCDEFGH`,
  }) satisfies DeviceAsk;

const settle = async (ask: DeviceAsk, answers: readonly Answer[]) => {
  const run = scripted(answers);

  try {
    const bearer = await awaitBearer(run.network, SITE, ask);

    return { bearer, outcome: "granted" satisfies Outcome, polls: run.polls(), waited: run.waited };
  } catch (error) {
    assert.ok(
      error instanceof SignInError,
      `threw something other than SignInError: ${String(error)}`,
    );

    return {
      bearer: null,
      outcome: outcomeOfMessage(error.message),
      polls: run.polls(),
      waited: run.waited,
    };
  }
};

const modelOf = (ask: DeviceAsk, answers: readonly Answer[]) => {
  let { expires_in: left, interval } = ask;
  let polls = 0;

  for (;;) {
    if (interval > left) {
      return { outcome: "ran-out" satisfies Outcome, polls };
    }

    left -= interval;
    const answer = answers.at(polls) ?? "pending";
    polls += 1;

    if (answer === "granted") {
      return { outcome: "granted" satisfies Outcome, polls };
    }

    if (answer === "access_denied") {
      return { outcome: "denied" satisfies Outcome, polls };
    }

    if (answer === "expired_token") {
      return { outcome: "ran-out" satisfies Outcome, polls };
    }

    if (answer === "unknown_code") {
      return { outcome: "refused" satisfies Outcome, polls };
    }

    if (answer === "slow_down" || answer === "rate-limited" || answer === "dropped") {
      interval += 5;
    }
  }
};

const runs = fc.record({
  answers: fc.array(fc.constantFrom(...ANSWERS), { maxLength: 40 }),
  expiresIn: fc.integer({ max: 900, min: 1 }),
  interval: fc.integer({ max: 30, min: 1 }),
});

describe("awaitBearer, over any sequence of the site's answers", () => {
  it("ends as the model of RFC 8628 polling says, after as many polls", async () => {
    await fc.assert(
      fc.property(runs, async ({ answers, expiresIn, interval }) => {
        const ask = askOf(expiresIn, interval);
        const settled = await settle(ask, answers);
        const model = modelOf(ask, answers);

        assert.equal(settled.outcome, model.outcome);
        assert.equal(settled.polls, model.polls);
      }),
      { numRuns: 1000 },
    );
  });

  it("never polls after the code expires, and never polls faster than asked", async () => {
    await fc.assert(
      fc.property(runs, async ({ answers, expiresIn, interval }) => {
        const { waited } = await settle(askOf(expiresIn, interval), answers);
        const total = waited.reduce((sum, ms) => sum + ms, 0);

        assert.ok(total <= expiresIn * 1000, `waited ${total} ms on a ${expiresIn} s code`);
        assert.ok(waited.every((ms, index) => index === 0 || ms >= (waited.at(index - 1) ?? ms)));
        assert.ok(waited.every((ms) => ms >= interval * 1000));
      }),
      { numRuns: 1000 },
    );
  });

  it("hands back a bearer only after the site granted one", async () => {
    await fc.assert(
      fc.property(runs, async ({ answers, expiresIn, interval }) => {
        const settled = await settle(askOf(expiresIn, interval), answers);

        assert.equal(
          settled.bearer,
          answers.slice(0, settled.polls).includes("granted") ? BEARER : null,
        );
      }),
      { numRuns: 1000 },
    );
  });
});

// if: init-docs
describe("the sign-in statechart in the docs", () => {
  it("names every answer the command handles", async () => {
    const chart = await readFile(
      new URL("../../web/content/docs/architecture/authentication.mdx", import.meta.url),
      "utf-8",
    );

    for (const code of [...Object.keys(BY_CODE), "HTTP 429", "no answer", "access_token granted"]) {
      assert.ok(
        chart.includes(`Waiting --> `) && chart.includes(`: ${code}`),
        `${code} is not on the chart`,
      );
    }
  });
});
// end: init-docs
