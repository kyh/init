import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import antiSlop from "ultracite/oxlint/anti-slop";
import { z } from "zod";

import { FEATURE_NAMES, FEATURES, isFeature, JSON_RULES, SHARED } from "./features.ts";
import type { FeatureName } from "./features.ts";
import { applyMarks } from "./marks.ts";
import type { IsOn } from "./marks.ts";
import { docsHomeOf, readmeOf, renamed } from "./rename.ts";
import type { Identity } from "./rename.ts";
import { ask } from "./shell.ts";

const WITHOUT = ".agents/skills/bootstrap/without";

const NOT_RENAMED = new Set(["LICENSE", "pnpm-lock.yaml"]);

const WORKSPACE = "pnpm-workspace.yaml";

type Files = Map<string, { readonly bytes: Buffer; readonly mode: number } | { link: string }>;

const isInside = (file: string, paths: readonly string[]) =>
  paths.some((owned) => file === owned || file.startsWith(`${owned}/`));

const asked = (features: readonly FeatureName[]) => {
  const isOn: IsOn = (word) => {
    if (word !== "init" && !isFeature(word)) {
      throw new Error(`${word} is not a feature: features.ts lists them`);
    }

    return features.some((feature) => feature === word);
  };

  return isOn;
};

const holds = (when: string, isOn: IsOn) => applyMarks("x.ts", `x // if: ${when}`, isOn) === "x";

const jsonSchema = z.record(z.string(), z.json());

const withoutKey = (
  json: z.JSONType,
  [key = "", ...rest]: readonly string[],
  file: string,
  otherwise?: string,
): z.JSONType => {
  if (Array.isArray(json)) {
    if (!json.includes(key)) {
      throw new Error(`${file} has no ${key}: update JSON_RULES in features.ts`);
    }

    return json.filter((item) => item !== key);
  }

  const object = jsonSchema.parse(json);
  const value = object[key];

  if (value === undefined) {
    throw new Error(`${file} has no ${key}: update JSON_RULES in features.ts`);
  }

  if (rest.length > 0) {
    return { ...object, [key]: withoutKey(value, rest, file, otherwise) };
  }

  return Object.fromEntries(
    Object.entries(object).flatMap(([name, kept]) => {
      if (name !== key) {
        return [[name, kept]];
      }

      return otherwise === undefined ? [] : [[name, otherwise]];
    }),
  );
};

const applyJsonRules = (file: string, text: string, isOn: IsOn) => {
  const cuts = JSON_RULES.filter((rule) => rule.file === file && !holds(rule.when, isOn));

  if (cuts.length === 0) {
    return text;
  }

  let json: z.JSONType = jsonSchema.parse(JSON.parse(text));

  for (const { at, otherwise } of cuts) {
    json = withoutKey(json, at, file, otherwise);
  }

  return `${JSON.stringify(json, null, 2)}\n`;
};

const pruneCatalog = (workspace: string, manifests: readonly string[]) => {
  const start = workspace.indexOf("\ncatalog:\n");
  const end = workspace.indexOf("\n\n", start + 1);

  const kept = workspace
    .slice(start, end)
    .split("\n")
    .filter((line) => {
      const name = /^ {2}"?(?<name>[^":]+)"?:/u.exec(line)?.groups?.name;

      return (
        name === undefined ||
        manifests.some((manifest) => manifest.includes(`"${name}": "catalog:"`))
      );
    });

  return workspace.slice(0, start) + kept.join("\n") + workspace.slice(end);
};

const filesIn = (folder: string) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)))
    : [];

const trackedFiles = (root: string) => {
  const args = ["ls-files", "--cached", "--others", "--exclude-standard", "-z"];

  return ask("git", args, { cwd: root })
    .split("\0")
    .filter(
      (file) =>
        file !== "" && lstatSync(path.join(root, file), { throwIfNoEntry: false }) !== undefined,
    );
};

/**
 * The project that `features` and `identity` make of the init in `root`, in memory: before the
 * formatter, and with init's lockfile. Throws when a mark or a rule no longer fits the code.
 */
export const render = (root: string, features: readonly FeatureName[], identity: Identity) => {
  const isOn = asked(features);
  const off = FEATURE_NAMES.filter((name) => !isOn(name));

  const gone = [
    ...off.flatMap((name) => FEATURES[name].owns),
    ...SHARED.filter(({ when }) => !holds(when, isOn)).flatMap(({ paths }) => paths),
  ];

  const moves = off.flatMap((name) => Object.entries(FEATURES[name].moves ?? {}));

  const moved = (text: string) => {
    let result = text;

    for (const [from, to] of moves) {
      result = result.replaceAll(from, to);
    }

    return result;
  };

  const sources = new Map(
    trackedFiles(root)
      .filter((file) => !isInside(file, gone))
      .map((file) => [file, path.join(root, file)]),
  );

  for (const name of off) {
    const others = gone.filter((owned) => !FEATURES[name].owns.includes(owned));

    for (const file of filesIn(path.join(root, WITHOUT, name)).filter(
      (variant) => !isInside(variant, others),
    )) {
      sources.set(file, path.join(root, WITHOUT, name, file));
    }
  }

  const files: Files = new Map();

  for (const [file, source] of sources) {
    const { mode } = lstatSync(source);

    if (lstatSync(source).isSymbolicLink()) {
      files.set(file, { link: readlinkSync(source) });
    } else {
      const bytes = readFileSync(source);

      if (bytes.includes(0) || NOT_RENAMED.has(file)) {
        files.set(moved(file), { bytes, mode });
      } else {
        const marked = applyMarks(file, bytes.toString("utf-8"), isOn);
        const text = renamed(applyJsonRules(file, moved(marked), isOn), identity);

        files.set(moved(file), { bytes: Buffer.from(text), mode });
      }
    }
  }

  const write = (file: string, text: string) => {
    files.set(file, { bytes: Buffer.from(text), mode: 0o644 });
  };

  const textOf = (file: string) => {
    const entry = files.get(file);

    return entry !== undefined && "bytes" in entry ? entry.bytes.toString("utf-8") : "";
  };

  write("README.md", readmeOf(identity));

  if (isOn("docs") && !isOn("init-docs")) {
    write(
      "apps/web/content/docs/index.mdx",
      docsHomeOf(identity, new Date().toISOString().slice(0, 10)),
    );
  }

  write(
    WORKSPACE,
    pruneCatalog(
      textOf(WORKSPACE),
      [...files.keys()].flatMap((file) => (file.endsWith("package.json") ? [textOf(file)] : [])),
    ),
  );

  return files;
};

const LINT_CONFIG = ".render-lint.json";

const UNUSED_IMPORTS = {
  categories: { correctness: "off" },
  plugins: [],
  rules: { "no-unused-vars": "error" },
};

const SPACING = {
  categories: { correctness: "off" },
  jsPlugins: antiSlop.jsPlugins,
  plugins: [],
  rules: { "anti-slop/require-readable-spacing": "error" },
};

const tool = (root: string, name: string, args: readonly string[], cwd: string) => {
  const { status, stderr, stdout } = spawnSync(path.join(root, "node_modules/.bin", name), args, {
    cwd,
    encoding: "utf-8",
  });

  return { said: `${stdout}${stderr}`, status };
};

const fixUntilStable = (root: string, folder: string, fix: string, before = "") => {
  const { said } = tool(root, "oxlint", ["--config", LINT_CONFIG, fix], folder);

  if (said !== before) {
    fixUntilStable(root, folder, fix, said);
  }
};

const lintFix = (
  root: string,
  folder: string,
  config: typeof SPACING | typeof UNUSED_IMPORTS,
  fix: string,
) => {
  const file = path.join(folder, LINT_CONFIG);

  writeFileSync(file, JSON.stringify(config));
  fixUntilStable(root, folder, fix);
  rmSync(file);
};

const format = (root: string, folder: string) => {
  const { said, status } = tool(root, "oxfmt", ["--write"], folder);

  if (status !== 0) {
    throw new Error(`The formatter stopped:\n${said}`);
  }
};

/**
 * Writes `files` to `folder`, drops the imports that nothing uses any more, and formats the rest.
 * The linter fixes one import of a statement at a time, so it runs until nothing changes. A longer
 * or shorter name wraps other lines, and the linter wants a blank line after a wrapped one.
 */
export const writeProject = (root: string, folder: string, files: Files) => {
  for (const [file, entry] of files) {
    const target = path.join(folder, file);

    mkdirSync(path.dirname(target), { recursive: true });

    if ("link" in entry) {
      symlinkSync(entry.link, target);
    } else {
      writeFileSync(target, entry.bytes, { mode: entry.mode });
    }
  }

  lintFix(root, folder, UNUSED_IMPORTS, "--fix-suggestions");
  format(root, folder);
  lintFix(root, folder, SPACING, "--fix");
  format(root, folder);
};
