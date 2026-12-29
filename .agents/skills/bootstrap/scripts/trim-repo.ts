import { LEFTOVERS, TARGETS } from "./targets.ts";
import type { Edit, Target, TargetName } from "./targets.ts";

export const isTarget = (name: string): name is TargetName => Object.hasOwn(TARGETS, name);

/** Reads a repo file by its path from the root. */
type ReadFile = (file: string) => string;

const oneIndexOf = (text: string, find: string, file: string) => {
  const start = text.indexOf(find);

  if (start === -1 || text.includes(find, start + 1)) {
    const count = start === -1 ? "no longer in" : "more than once in";

    throw new Error(`${JSON.stringify(find)} is ${count} ${file}: update targets.ts`);
  }

  return start;
};

const applyEdit = (text: string, edit: Edit) => {
  if ("find" in edit) {
    const start = oneIndexOf(text, edit.find, edit.file);

    return text.slice(0, start) + edit.replace + text.slice(start + edit.find.length);
  }

  const start = oneIndexOf(text, edit.from, edit.file);
  const end = text.indexOf(edit.through, start + edit.from.length);

  if (end === -1) {
    throw new Error(
      `${JSON.stringify(edit.through)} never follows ${JSON.stringify(edit.from)} in ${edit.file}: update targets.ts`,
    );
  }

  return text.slice(0, start) + text.slice(end + edit.through.length);
};

const isInside = (file: string, paths: readonly string[]) =>
  paths.some((path) => file === path || file.startsWith(`${path}/`));

/**
 * What removing `names` deletes and rewrites, when `gone` were removed before. Throws, having
 * changed nothing, if an edit has gone stale.
 */
export const trimRepo = (
  names: readonly TargetName[],
  read: ReadFile,
  gone: readonly TargetName[] = [],
) => {
  const targets: readonly Target[] = names.map((name) => TARGETS[name]);
  const files = new Map<string, string>();

  const leftovers = LEFTOVERS.filter(
    ({ of }) =>
      of.some((name) => names.includes(name)) &&
      of.every((name) => names.includes(name) || gone.includes(name)),
  );

  const paths = [...targets, ...leftovers].flatMap((removed) => removed.paths ?? []);

  const missing = [
    ...paths,
    ...gone.flatMap((name) => TARGETS[name].paths),
    ...LEFTOVERS.filter(({ of }) => of.every((name) => gone.includes(name))).flatMap(
      (leftover) => leftover.paths ?? [],
    ),
  ];

  const isGone = (name: string) => [...names, ...gone].some((target) => target === name);

  for (const edit of [...targets, ...leftovers].flatMap(({ edits }) => edits)) {
    if (!isInside(edit.file, missing) && edit.unless?.every(isGone) !== true) {
      files.set(edit.file, applyEdit(files.get(edit.file) ?? read(edit.file), edit));
    }
  }

  return { files, paths };
};

/** `workspace` without the default catalog's entries that no package.json in `manifests` uses. */
export const pruneCatalog = (workspace: string, manifests: readonly string[]) => {
  const start = oneIndexOf(workspace, "\ncatalog:\n", "pnpm-workspace.yaml");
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
