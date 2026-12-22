import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { firstOrganizationSlug, signIn } from "../app-session.ts";
import { appUrl } from "../env.ts";
import { FLOWS } from "./flows.ts";
import type { Flow, FlowName } from "./flows.ts";
import { surfaces } from "./surfaces.ts";

const EVIDENCE_DIR = path.resolve(import.meta.dirname, "../../.evidence");

const BASE_URL = appUrl().replace(/\/$/u, "");

const USAGE = `pnpm e2e --list          the feature map: every flow, its route and its files
pnpm e2e <flow> [flow...]  drive those flows: the site, the desktop shell or the extension
pnpm e2e --all            drive every flow

Evidence lands in .evidence/<flow>/: before.png, after.png, a11y.txt, result.json.
Needs the dev server (pnpm dev:web) and a seeded database (pnpm db:seed).
Desktop and extension flows build their app first.`;

const isFlowName = (name: string): name is FlowName => Object.hasOwn(FLOWS, name);

const printMap = () => {
  const rows = Object.entries(FLOWS).map(([name, flow]) =>
    [
      `${name} — ${flow.summary}`,
      `  on:    ${flow.surface}`,
      `  route: ${flow.route}`,
      ...flow.files.map((file) => `  file:  ${file}`),
    ].join("\n"),
  );

  process.stdout.write(`${rows.join("\n\n")}\n`);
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

interface Result {
  readonly consoleErrors: readonly string[];
  readonly durationMs: number;
  readonly error: string | null;
  readonly flow: FlowName;
  readonly passed: boolean;
  readonly seen: readonly string[];
  readonly surface: Flow["surface"];
  readonly url: string | null;
}

type Surfaces = ReturnType<typeof surfaces>;

const rateLimitAddressOfFlow = (index: number) => `198.51.100.${(index % 254) + 1}`;

const runOne = async (
  opened: Surfaces,
  name: FlowName,
  flow: Flow,
  session: Session,
  clientIp: string,
) => {
  const dir = path.join(EVIDENCE_DIR, name);
  const consoleErrors: string[] = [];
  const startedAt = performance.now();

  await rm(dir, { force: true, recursive: true });
  await mkdir(dir, { recursive: true });

  const record = async (result: Result) => {
    await writeFile(path.join(dir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);

    return result;
  };

  const opening = async () => {
    try {
      const surface = await opened.open(
        flow.surface,
        flow.route.replaceAll("<slug>", session.slug).replace(/\?.*$/u, ""),
        flow.signsInItself ? null : cookiesFor(session.cookie),
        clientIp,
      );

      return { error: null, surface };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), surface: null };
    }
  };

  const { error: openError, surface } = await opening();

  if (surface === null) {
    return await record({
      consoleErrors,
      durationMs: Math.round(performance.now() - startedAt),
      error: `could not open the ${flow.surface} surface: ${openError}`,
      flow: name,
      passed: false,
      seen: [],
      surface: flow.surface,
      url: null,
    });
  }

  const { page } = surface;

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => consoleErrors.push(error.message));

  const settle = async () => {
    try {
      await page.screenshot({ caret: "initial", path: path.join(dir, "before.png") });

      const seen = await flow.run({
        baseUrl: BASE_URL,
        origin: surface.origin,
        page,
        slug: session.slug,
        stamp: Date.now().toString(36),
      });

      return { error: null, seen };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error), seen: [] };
    }
  };

  const capture = async () => {
    try {
      await page.screenshot({
        caret: "initial",
        fullPage: true,
        path: path.join(dir, "after.png"),
      });
      await writeFile(path.join(dir, "a11y.txt"), await page.locator("body").ariaSnapshot());

      return null;
    } catch (error) {
      return `could not capture the page: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  const shut = async () => {
    try {
      await surface.close();

      return null;
    } catch (error) {
      return `could not close the ${flow.surface} surface: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  const outcome = await settle();
  const captureError = await capture();
  const url = page.url();
  const closeError = await shut();
  const error = outcome.error ?? captureError ?? closeError;

  return await record({
    consoleErrors,
    durationMs: Math.round(performance.now() - startedAt),
    error,
    flow: name,
    passed: error === null,
    seen: outcome.seen,
    surface: flow.surface,
    url,
  });
};

const runAll = async (
  opened: Surfaces,
  names: readonly FlowName[],
  session: Session,
  done: readonly Result[] = [],
) => {
  const [name, ...rest] = names;

  if (name === undefined) {
    return done;
  }

  const result = await runOne(
    opened,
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

  return await runAll(opened, rest, session, [...done, result]);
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
  const opened = surfaces(BASE_URL);

  try {
    const results = await runAll(opened, names.filter(isFlowName), session);

    return results.every((result) => result.passed) ? 0 : 1;
  } finally {
    await opened.close();
  }
};

process.exitCode = await main();
