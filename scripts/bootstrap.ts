import { execSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { startedByClaude } from "./env.ts";

const { yes = false } = parseArgs({ options: { yes: { type: "boolean" } } }).values;

const ROOT_DIR = path.resolve(import.meta.dirname, "..");

const SKILL = ".agents/skills/bootstrap/SKILL.md";

const CYAN = "\u001B[36m";
const DIM = "\u001B[2m";
const RESET = "\u001B[0m";
const GREEN = "\u001B[32m";

const at = (file: string) => path.join(ROOT_DIR, file);

const run = (command: string) => {
  execSync(command, { cwd: ROOT_DIR, stdio: "inherit" });
};

const createEnv = () => {
  if (existsSync(at(".env"))) {
    console.log("  ✓ .env already exists, skipping");

    return;
  }

  const secret = `BETTER_AUTH_SECRET="${randomBytes(32).toString("base64")}"`;

  const env = readFileSync(at(".env.example"), "utf-8").replace(
    /^BETTER_AUTH_SECRET=.*$/mu,
    secret,
  );

  writeFileSync(at(".env"), env);
  console.log("  ✓ .env created from .env.example, with a fresh BETTER_AUTH_SECRET");
};

const startPostgres = () => {
  console.log("\nStarting local Supabase...");

  try {
    run("pnpm db:start");
  } catch (error) {
    console.log(
      `\n  ${DIM}✗ Local Supabase didn't start.${RESET} Its native runtime needs macOS 14+ on ` +
        "Apple silicon or Linux (glibc 2.35+); other platforms aren't supported. As root, the " +
        "CLI's message above says how to run Postgres as another user.",
    );
    throw error;
  }

  console.log("  ✓ Postgres ready");
};

const pushSchema = () => {
  console.log("\nPushing database schema...");
  run("pnpm db:push");
  console.log("  ✓ Schema pushed to the dev and test databases");
};

const runSeed = () => {
  console.log("\nSeeding database...");

  try {
    run("pnpm db:seed");
  } catch (error) {
    console.log(
      `\n  ${DIM}✗ Seeding failed.${RESET} If the local database has a leftover or conflicting ` +
        "schema, run 'pnpm db:reset' to rebuild it, then re-run 'pnpm bootstrap --yes'.",
    );
    throw error;
  }

  console.log("  ✓ Seeded dev user + sample data");
};

const checkAgentTooling = () => {
  console.log("\nAgent tooling...");

  console.log(
    `  ${DIM}○ Workflow skills and a browser agent install at user level${RESET} ` +
      "(recommendations: .agents/skills/practices-development/SKILL.md)",
  );
};

const provision = () => {
  console.log("\nConfiguring environment...");
  createEnv();
  startPostgres();
  pushSchema();
  runSeed();
  checkAgentTooling();

  console.log(`\n  ${GREEN}Setup complete!${RESET}\n`);
  console.log(`  Start:  ${CYAN}pnpm dev${RESET}       (web → http://localhost:3000)`);
  console.log(
    `  Verify: ${CYAN}pnpm verify${RESET}    (the static CI gate; AGENTS.md lists the rest)`,
  );
  console.log(
    `  Login:  ${CYAN}dev@init.local${RESET}, code from ${CYAN}pnpm sign-in-code${RESET}  (seeded)`,
  );
  console.log(`  Agents: read ${CYAN}AGENTS.md${RESET}\n`);
};

const isPersonStartingAProject = () =>
  existsSync(at(SKILL)) &&
  process.stdin.isTTY &&
  process.stdout.isTTY &&
  !yes &&
  !startedByClaude();

const openClaude = () => {
  console.log("\n  Opening Claude to turn this copy of init into your project...\n");

  const { error, status } = spawnSync("claude", ["/bootstrap"], {
    cwd: ROOT_DIR,
    shell: process.platform === "win32",
    stdio: "inherit",
  });

  if (error === undefined) {
    return status ?? 1;
  }

  console.error(
    `  ${DIM}✗ Couldn't start Claude Code (${error.message}).${RESET} Either:\n` +
      `  - install it (https://code.claude.com/docs/en/setup) and run ${CYAN}pnpm bootstrap${RESET} again\n` +
      `  - tell another coding agent: ${CYAN}Follow ${SKILL}${RESET}\n` +
      `  - run init as it is, with every app: ${CYAN}pnpm bootstrap --yes${RESET}\n`,
  );

  return 1;
};

if (isPersonStartingAProject()) {
  process.exitCode = openClaude();
} else {
  provision();
}
