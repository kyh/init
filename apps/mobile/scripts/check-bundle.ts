import { spawn } from "node:child_process";
import { once } from "node:events";
import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { devNull } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";

const root = path.resolve(import.meta.dirname, "..");

const read = (pattern: string) =>
  globSync(pattern, { cwd: root }).map((file) => readFileSync(path.join(root, file), "utf-8"));

const HERMESC = new Map<string, string>([
  ["darwin", "osx-bin/hermesc"],
  ["linux", "linux64-bin/hermesc"],
  ["win32", "win64-bin/hermesc.exe"],
]);

const hermesc = () => {
  const binary = HERMESC.get(process.platform);

  if (binary === undefined) {
    throw new Error(`Hermes has no compiler for ${process.platform}.`);
  }

  const reactNative = createRequire(import.meta.url).resolve("react-native/package.json");
  const compiler = createRequire(reactNative).resolve("hermes-compiler/package.json");

  return path.join(path.dirname(compiler), "hermesc", binary);
};

const compile = async (compiler: string, bundle: string) => {
  const child = spawn(compiler, ["-emit-binary", "-out", devNull, bundle, "-O"], {
    cwd: root,
    stdio: ["ignore", "ignore", "pipe"],
  });

  const [output] = await Promise.all([text(child.stderr), once(child, "close")]);

  if (child.exitCode !== 0) {
    const errors = output.split("\n").filter((line) => line.includes(": error: "));
    const reason = errors.length > 0 ? errors.join("\n") : output;

    throw new Error(`Hermes can't compile ${bundle}:\n${reason.slice(0, 2000)}`);
  }
};

const tokens = [
  ...read("src/styles.css")
    .join("")
    .matchAll(/^\s*--color-(?<name>[\w-]+):/gmu),
].map(({ groups }) => groups?.name ?? "");

const colorClass = new RegExp(
  String.raw`(?<![\w:-])(?:[a-z]+:)*(?:bg|border|text)-(?:${tokens.join("|")})(?:/\d+)?(?![\w/-])`,
  "gu",
);

const used = new Set(read("src/**/*.tsx").flatMap((source) => source.match(colorClass) ?? []));

if (used.size === 0) {
  throw new Error("Found no color classes in src: check how this script looks for them.");
}

for (const platform of ["android", "ios"]) {
  const bundle = read(`dist/_expo/static/js/${platform}/*.js`).join("");

  const missing = [...used].filter(
    (name) =>
      !new RegExp(String.raw`\["${name}",\[\{s:\[[^\]]*\],d:\[(?!\[\[\{\},"var")`, "u").test(
        bundle,
      ),
  );

  if (missing.length > 0) {
    throw new Error(
      `The ${platform} bundle has no fixed color for: ${missing.join(", ")}. See Styling in apps/mobile/AGENTS.md.`,
    );
  }
}

const bundles = globSync("dist/_expo/static/js/{android,ios}/*.js", { cwd: root });
const compiler = hermesc();

await Promise.all(
  bundles.map(async (bundle) => {
    await compile(compiler, bundle);
  }),
);

console.log(`Both bundles style all ${used.size} color classes and compile for Hermes.`);
