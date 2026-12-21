import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import type { Browser } from "playwright-core";

import { firstOrganizationSlug, signIn } from "../app-session.ts";
import { appUrl, chromiumPath } from "../env.ts";
import { FLOWS } from "./flows.ts";
import type { Flow, FlowName } from "./flows.ts";

const EVIDENCE_DIR = path.resolve(import.meta.dirname, "../../.evidence");

const BASE_URL = appUrl().replace(/\/$/u, "");

const USAGE = `pnpm prove --list          the feature map: every flow, its route and its files
pnpm prove <flow> [flow...]  drive those flows in a real browser
pnpm prove --all            drive every flow

Evidence lands in .evidence/<flow>/: before.png, after.png, a11y.txt, result.json.
Needs the dev server (pnpm dev:web) and a seeded database (pnpm db:seed).`;

const isFlowName = (name: string): name is FlowName => Object.hasOwn(FLOWS, name);

const printMap = () => {
  const rows = Object.entries(FLOWS).map(([name, flow]) =>
    [
      `${name} — ${flow.summary}`,
      `  route: ${flow.route}`,
      ...flow.files.map((file) => `  file:  ${file}`),
    ].join("\n"),
  );

  process.stdout.write(`${rows.join("\n\n")}\n`);
};

const launch = async () => {
  const executablePath = chromiumPath();

  try {
    return await chromium.launch(executablePath === undefined ? {} : { executablePath });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(
      `could not launch Chromium (${reason}). ` +
        "Run `pnpm exec playwright-core install chromium-headless-shell`, " +
        "or point PROVE_CHROMIUM at a Chromium binary.",
      { cause: error },
    );
  }
};

interface Session {
  readonly cookie: string;
  readonly slug: string;
}

const openSession = async () => {
  const cookie = await signIn(BASE_URL);

  return { cookie, slug: await firstOrganizationSlug(BASE_URL, cookie) } satisfies Session;
};

const cookiesFor = (cookie: string) => {
  const { hostname } = new URL(BASE_URL);

  return cookie.split("; ").map((pair) => {
    const [name = "", ...rest] = pair.split("=");

    return { domain: hostname, name, path: "/", value: rest.join("=") };
  });
};

const rateLimitAddressOfFlow = (index: number) => `198.51.100.${(index % 254) + 1}`;

const proveOne = async (
  browser: Browser,
  name: FlowName,
  flow: Flow,
  session: Session,
  clientIp: string,
) => {
  const dir = path.join(EVIDENCE_DIR, name);
  const consoleErrors: string[] = [];

  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": clientIp },
    viewport: { height: 900, width: 1280 },
  });

  const page = await context.newPage();
  const startedAt = performance.now();

  await rm(dir, { force: true, recursive: true });
  await mkdir(dir, { recursive: true });

  if (!flow.signsInItself) {
    await context.addCookies(cookiesFor(session.cookie));
  }

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  const settle = async () => {
    try {
      const seen = await flow.run({
        baseUrl: BASE_URL,
        page,
        slug: session.slug,
        stamp: Date.now().toString(36),
      });

      return { error: null, seen };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), seen: [] };
    }
  };

  await page.goto(
    `${BASE_URL}${flow.route.replaceAll("<slug>", session.slug).replace(/\?.*$/u, "")}`,
  );
  await page.screenshot({ caret: "initial", path: path.join(dir, "before.png") });

  const outcome = await settle();

  await page.screenshot({ caret: "initial", fullPage: true, path: path.join(dir, "after.png") });
  await writeFile(path.join(dir, "a11y.txt"), await page.locator("body").ariaSnapshot());

  const result = {
    consoleErrors,
    durationMs: Math.round(performance.now() - startedAt),
    error: outcome.error,
    flow: name,
    passed: outcome.error === null,
    seen: outcome.seen,
    url: page.url(),
  };

  await writeFile(path.join(dir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
  await context.close();

  return result;
};

type Result = Awaited<ReturnType<typeof proveOne>>;

const proveAll = async (
  browser: Browser,
  names: readonly FlowName[],
  session: Session,
  done: readonly Result[] = [],
) => {
  const [name, ...rest] = names;

  if (name === undefined) {
    return done;
  }

  const result = await proveOne(
    browser,
    name,
    FLOWS[name],
    session,
    rateLimitAddressOfFlow(done.length),
  );

  const mark = result.passed ? "✓" : "✗";

  process.stdout.write(`${mark} ${name} (${result.durationMs} ms) → .evidence/${name}/\n`);

  if (!result.passed) {
    process.stdout.write(`  ${String(result.error)}\n`);
  }

  if (result.consoleErrors.length > 0) {
    process.stdout.write(`  console errors: ${result.consoleErrors.length} (see result.json)\n`);
  }

  return await proveAll(browser, rest, session, [...done, result]);
};

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { all: { type: "boolean" }, help: { type: "boolean" }, list: { type: "boolean" } },
  });

  if (values.list === true) {
    printMap();

    return 0;
  }

  const names = values.all === true ? Object.keys(FLOWS) : positionals;
  const unknown = names.filter((name) => !isFlowName(name));

  if (values.help === true || names.length === 0 || unknown.length > 0) {
    const problem = unknown.length > 0 ? `unknown flow: ${unknown.join(", ")}\n\n` : "";

    process.stderr.write(`${problem}${USAGE}\n`);

    return values.help === true ? 0 : 2;
  }

  const session = await openSession();
  const browser = await launch();

  try {
    const results = await proveAll(browser, names.filter(isFlowName), session);

    return results.every((result) => result.passed) ? 0 : 1;
  } finally {
    await browser.close();
  }
};

process.exitCode = await main();
