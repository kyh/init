import { shownCode } from "@repo/contract/command/command-sign-in";
import { ORPCError } from "@orpc/client";
import { defineCommand, renderUsage, runCommand } from "citty";
import type { ArgsDef, CommandDef, ParsedArgs } from "citty";
import { z } from "zod";
import type { ConsolaInstance } from "consola";

import { COMMAND_TOOLS } from "./command-tools.ts";
import type { CommandTool } from "./command-tools.ts";
import { credentialsPath, forgetHeld, readHeld, writeHeld } from "./credentials.ts";
import type { Held } from "./credentials.ts";
import { askDeviceCode, awaitBearer, checkSession, SignInError } from "./device-sign-in.ts";
import type { CommandEnv } from "./env.ts";
import { apiLink } from "./api-link.ts";
import { printable } from "./output.ts";
import type { Answer } from "./output.ts";
import { COMMAND, DEFAULT_SITE, VERSION } from "./product.ts";
import { refuseStrays, toolArguments, toolFlags, UsageError } from "./tool-args.ts";

export interface Io {
  readonly env: CommandEnv;
  readonly fetch: typeof fetch;
  readonly open: (url: URL) => void;
  readonly out: (text: string) => void;
  readonly say: ConsolaInstance;
  readonly userAgent: string;
  readonly wait: (ms: number) => Promise<void>;
}

class SignedOutError extends Error {
  constructor() {
    super(`You're signed out. Run \`${COMMAND} sign-in\` first.`);
    this.name = "SignedOutError";
  }
}

const JSON_FLAG: ArgsDef = { json: { description: "Print the answer as JSON", type: "boolean" } };

const SIGN_IN_FLAGS: ArgsDef = {
  ...JSON_FLAG,
  site: { description: "The site to sign in to", type: "string", valueHint: "address" },
};

const FIELD_FLAG: ArgsDef = {
  field: {
    description: "Print one value of the JSON answer, by a dotted path like items[0].id",
    type: "string",
    valueHint: "path",
  },
};

const siteOf = (raw: string | undefined) => {
  const site = raw ?? DEFAULT_SITE;

  if (!URL.canParse(site)) {
    throw new UsageError(`"${site}" isn't an address.`);
  }

  return new URL(site).origin;
};

const heldOrSignedOut = async (io: Io) => {
  const held = await readHeld(credentialsPath(io.env));

  if (held === null) {
    throw new SignedOutError();
  }

  return held;
};

const printAnswer = (io: Io, answer: Answer, field: string | null) => {
  io.out(printable(answer, field));
};

const JSON_AND_FIELD_FLAGS: ArgsDef = { ...JSON_FLAG, ...FIELD_FLAG };

const flagsSchema = z.object({
  field: z.string().optional(),
  json: z.boolean().optional(),
  site: z.string().optional(),
});

const flagsOf = (args: ParsedArgs, takes: ArgsDef) => {
  refuseStrays(args, takes);

  return flagsSchema.parse(args);
};

const signIn = (io: Io) =>
  defineCommand({
    args: SIGN_IN_FLAGS,
    meta: { description: "Sign in, by a code you allow on the site", name: "sign-in" },
    run: async ({ args }) => {
      const flags = flagsOf(args, SIGN_IN_FLAGS);
      const site = siteOf(flags.site ?? io.env.INIT_SITE);
      const ask = await askDeviceCode(io, site);
      const page = new URL(ask.verification_uri_complete);

      io.say.box(`Your code: ${shownCode(ask.user_code)}`);
      io.say.info(`Opening ${page.href} to allow it. If it doesn't open, visit it yourself.`);
      io.open(page);
      io.say.start("Waiting for you to allow it…");

      const bearer = await awaitBearer(io, site, ask);
      const checked = await checkSession(io, site, bearer);

      if (checked.kind === "signed-out") {
        throw new SignInError(
          `${site} allowed the code but doesn't take the sign-in. Run \`${COMMAND} sign-in\` again.`,
        );
      }

      const email = checked.kind === "signed-in" ? checked.email : "";
      const held = { bearer, email, site } satisfies Held;
      await writeHeld(credentialsPath(io.env), held);

      if (flags.json === true) {
        printAnswer(io, { email, site }, null);
      } else if (checked.kind === "signed-in") {
        io.say.success(`Signed in to ${site} as ${email}.`);
      } else {
        io.say.success(`Signed in to ${site}. Run \`${COMMAND} whoami\` to see as whom.`);
      }
    },
  });

const signOut = (io: Io) =>
  defineCommand({
    meta: {
      description: "Sign out on this computer, and end its sign-in on the site",
      name: "sign-out",
    },
    run: async ({ args }) => {
      refuseStrays(args, {});

      const file = credentialsPath(io.env);
      const held = await readHeld(file);

      if (held !== null) {
        const ended = await io
          .fetch(new URL("/api/auth/sign-out", held.site), {
            headers: { authorization: `Bearer ${held.bearer}`, "user-agent": io.userAgent },
            method: "POST",
          })
          .then((response) => response.ok)
          .catch(() => false);

        if (!ended) {
          io.say.warn("The site didn't end the sign-in, so only this computer forgets it.");
        }
      }

      await forgetHeld(file);
      io.say.success("Signed out.");
    },
  });

const whoami = (io: Io) =>
  defineCommand({
    args: JSON_AND_FIELD_FLAGS,
    meta: { description: "Say who you're signed in as", name: "whoami" },
    run: async ({ args }) => {
      const flags = flagsOf(args, JSON_AND_FIELD_FLAGS);
      const held = await heldOrSignedOut(io);
      const checked = await checkSession(io, held.site, held.bearer);

      if (checked.kind === "signed-out") {
        throw new SignedOutError();
      }

      if (checked.kind === "unknown") {
        throw new SignInError(`${held.site} didn't say who's signed in. Try again.`);
      }

      const { email } = checked;
      const answer = { email, site: held.site };

      if (flags.json === true || flags.field !== undefined) {
        printAnswer(io, answer, flags.field ?? null);
      } else {
        io.out(`${email} on ${held.site}`);
      }
    },
  });

const listTools = (io: Io) =>
  defineCommand({
    args: JSON_FLAG,
    meta: { description: "List the tools you can run", name: "tools" },
    run: ({ args }) => {
      if (flagsOf(args, JSON_FLAG).json === true) {
        printAnswer(
          io,
          COMMAND_TOOLS.map(({ description, name, title }) => ({ description, name, title })),
          null,
        );

        return;
      }

      const width = Math.max(...COMMAND_TOOLS.map(({ name }) => name.length));

      for (const { name, title } of COMMAND_TOOLS) {
        io.out(`${name.padEnd(width)}  ${title}`);
      }
    },
  });

const runTool = (io: Io, tool: CommandTool) => {
  const takes: ArgsDef = { ...toolFlags(tool), ...FIELD_FLAG };

  return defineCommand({
    args: takes,
    meta: { description: tool.title, name: tool.name },
    run: async ({ args }) => {
      const { field } = flagsOf(args, takes);
      const input = toolArguments(tool, args);
      const held = await heldOrSignedOut(io);

      const called = await apiLink(held, io).call([...tool.path], input, { context: {} });
      // oxlint-disable-next-line unicorn/prefer-structured-clone -- a JSON round trip, so a Date prints as its ISO string
      const answer = z.json().parse(JSON.parse(JSON.stringify(called)));

      printAnswer(io, answer, field ?? null);
    },
  });
};

const subCommandsOf = (io: Io) =>
  new Map<string, CommandDef>([
    ["sign-in", signIn(io)],
    ["sign-out", signOut(io)],
    ["tools", listTools(io)],
    ["whoami", whoami(io)],
    ...COMMAND_TOOLS.map((tool) => [tool.name, runTool(io, tool)] satisfies [string, CommandDef]),
  ]);

const mainOf = (subCommands: ReadonlyMap<string, CommandDef>) =>
  defineCommand({
    meta: {
      description: "The app's API from the command line, signed in as you.",
      name: COMMAND,
      version: VERSION,
    },
    subCommands: Object.fromEntries(subCommands),
  });

const HELP_FLAGS = new Set(["--help", "-h"]);

interface Refusal {
  readonly code: number;
  readonly message: string | null;
}

const refusalOf = (io: Io, error: Error) => {
  if (error instanceof UsageError || error instanceof SignedOutError) {
    return { code: 2, message: error.message } satisfies Refusal;
  }

  if (error instanceof SignInError) {
    return { code: 1, message: error.message } satisfies Refusal;
  }

  if (error instanceof ORPCError && error.code === "UNAUTHORIZED") {
    return { code: 2, message: new SignedOutError().message } satisfies Refusal;
  }

  if (error instanceof ORPCError) {
    return { code: 1, message: error.message } satisfies Refusal;
  }

  if (error.name === "CLIError") {
    return {
      code: 2,
      message: `${error.message}. Run \`${COMMAND} --help\` for what it takes.`,
    } satisfies Refusal;
  }

  if (error instanceof TypeError) {
    return {
      code: 1,
      message: "The site couldn't be reached. Check your connection and --site.",
    } satisfies Refusal;
  }

  io.say.error(error);

  return { code: 1, message: null } satisfies Refusal;
};

export const run = async (io: Io, argv: readonly string[]) => {
  const subCommands = subCommandsOf(io);
  const main = mainOf(subCommands);
  const [first] = argv;

  if (argv.some((word) => HELP_FLAGS.has(word))) {
    const sub = first === undefined ? undefined : subCommands.get(first);
    const tool = COMMAND_TOOLS.find(({ name }) => name === first);
    io.out(sub === undefined ? await renderUsage(main) : await renderUsage(sub, main));

    if (tool !== undefined) {
      io.out(`${tool.description}\n`);
    }

    return 0;
  }

  if (first === undefined) {
    io.out(await renderUsage(main));

    return 0;
  }

  if (argv.length === 1 && first === "--version") {
    io.out(VERSION);

    return 0;
  }

  try {
    await runCommand(main, { rawArgs: [...argv] });

    return 0;
  } catch (error) {
    const { code, message } = refusalOf(
      io,
      error instanceof Error ? error : new Error(String(error)),
    );

    if (message !== null) {
      io.say.error(message);
    }

    return code;
  }
};
