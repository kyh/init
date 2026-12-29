import { spawnSync } from "node:child_process";
import { existsSync, globSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { TARGETS } from "./targets.ts";
import type { TargetName } from "./targets.ts";
import { isTarget, pruneCatalog, trimRepo } from "./trim-repo.ts";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

const USAGE = `pnpm exec node .agents/skills/bootstrap/scripts/trim.ts <target...>

Removes each target's folders and every trace of it in code and config, then lists the
places that still mention it. Targets: ${Object.keys(TARGETS).join(", ")}.`;

const WORKSPACE = "pnpm-workspace.yaml";

const isHere = (name: TargetName) =>
  TARGETS[name].paths.some((target) => existsSync(path.join(ROOT, target)));

const read = (file: string) => readFileSync(path.join(ROOT, file), "utf-8");

const write = (file: string, text: string) => {
  writeFileSync(path.join(ROOT, file), text);
};

const mentionsOf = (pattern: string) =>
  spawnSync(
    "git",
    [
      "grep",
      "--no-index",
      "--exclude-standard",
      "-noiIP",
      `.{0,50}(${pattern}).{0,50}`,
      "--",
      ".",
      ":!pnpm-lock.yaml",
      ":!.agents/skills/bootstrap",
      ":!LICENSE",
      ":!*.test.ts",
    ],
    { cwd: ROOT, encoding: "utf-8" },
  ).stdout.trim();

const main = (args: readonly string[]) => {
  const names = args.filter(isTarget);

  if (names.length === 0 || names.length < args.length) {
    console.error(USAGE);

    return 2;
  }

  const wanted: readonly TargetName[] = names.includes("docs-site") ? [...names, "docs"] : names;
  const present = [...new Set(wanted)].filter(isHere);

  const gone = Object.keys(TARGETS)
    .filter(isTarget)
    .filter((name) => !isHere(name));

  const { files, paths } = trimRepo(present, read, gone);

  for (const [file, text] of files) {
    write(file, text);
  }

  for (const target of paths) {
    rmSync(path.join(ROOT, target), { force: true, recursive: true });
  }

  const manifests = globSync(["package.json", "{apps,packages}/*/package.json"], { cwd: ROOT });

  write(WORKSPACE, pruneCatalog(read(WORKSPACE), manifests.map(read)));

  for (const name of names) {
    console.log(`\nRemoved ${name}. What still mentions it, by line:`);
    console.log(mentionsOf(TARGETS[name].mentions) || "  none");
  }

  console.log("\nNext: pnpm install && pnpm typecheck && pnpm lint:fix && pnpm format:fix");

  return 0;
};

process.exitCode = main(process.argv.slice(2));
