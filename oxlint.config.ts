import { defineConfig } from "oxlint";
import outtrue from "outtrue/configs/strict.json" with { type: "json" };
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";

const noDatabase = {
  group: ["@repo/db", "@repo/db/**"],
  message: "Only @repo/service talks to Postgres. Go through an oRPC procedure.",
};

const noService = {
  group: ["@repo/service", "@repo/service/**"],
  message:
    "@repo/service is server code. Type against @repo/contract and check roles with @repo/permissions.",
};

const noNode = {
  group: ["node:*"],
  message: "@repo/contract ships inside every client. Node built-ins belong in @repo/service.",
};

export default defineConfig({
  extends: [core, react, antiSlop, landmines],
  jsPlugins: [...landmines.jsPlugins, ...outtrue.jsPlugins, "./scripts/lint/repo-plugin.ts"],
  settings: {
    outtrue: {
      alias: { "#/": "src/", "@repo/ui/components/": "../../packages/ui/src/components/" },
      primitives: ["@repo/ui/components/", "src/components"],
    },
  },
  options: { denyWarnings: true, reportUnusedDisableDirectives: "error", typeAware: true },
  ignorePatterns: [
    ...core.ignorePatterns,
    ".agents/skills/bootstrap", // if: init
    "packages/init/without", // if: init
    ".wxt", // if: extension
    ".source",
    ".claude",
    ".codex",
  ],
  overrides: [
    {
      files: ["apps/**", "packages/**"],
      rules: {
        ...outtrue.rules,
        "outtrue/index-in-sync": "off",
        "outtrue/layout-only-classname": [
          "error",
          {
            allow: ["^capitalize$", "^cursor-"],
            allowFor: {
              Logo: ["^bg-", "^rounded-", "^text-"],
              Skeleton: ["^rounded", "^text-"],
              Spinner: ["^text-"],
            },
          },
        ],
        "outtrue/logical-properties": "off",
        "outtrue/text-contrast": ["error", { level: "AA" }],
      },
    },
    {
      files: ["**/env.ts"],
      rules: { "node/no-process-env": "off" },
    },
    { files: ["apps/web/**"], plugins: next.plugins, rules: next.rules },
    {
      files: [
        "apps/web/**",
        "apps/cli/**", // if: cli
        "packages/permissions/**",
      ],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase] }] },
    },
    {
      files: [
        "apps/mobile/**", // if: mobile
        "apps/extension/**", // if: extension
        "apps/desktop/**", // if: desktop
        "packages/ui/**",
      ],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService] }] },
    },
    // if: mobile
    {
      files: ["apps/mobile/**"],
      rules: { "import/extensions": "off", "outtrue/no-template-classname": "off" },
    },
    // end: mobile
    {
      files: ["packages/ui/**"],
      rules: {
        "outtrue/layout-only-classname": "off",
        "outtrue/no-important": ["error", { allow: ["^top-1/2!$"] }],
        "outtrue/no-reach-in-selectors": "off",
      },
    },
    {
      files: ["packages/db/src/**"],
      rules: { "repo/rls-tables": "error" },
    },
    {
      files: ["packages/contract/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService] }] },
    },
    {
      files: ["packages/contract/src/**"],
      excludeFiles: ["**/*.test.ts"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService, noNode] }] },
    },
    // if: mobile
    {
      files: ["apps/mobile/metro.config.cjs"],
      rules: {
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
      },
    },
    // end: mobile
  ],
  rules: {
    // if: init
    "landmines/no-comments": ["error", { allow: ["WARNING", "SAFETY", "if", "else", "end"] }],
    "no-inline-comments": ["error", { ignorePattern: "^ if: " }],
    // end: init
    "anti-slop/require-safety-comment-for-type-assertion": "off",
    "import/extensions": ["error", "always", { checkTypeImports: true, ignorePackages: true }],
    "repo/no-auth-fetch-options": "error",
    "repo/no-server-actions": "error",
    "node/no-process-env": "error",
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/no-floating-promises": [
      "error",
      {
        allowForKnownSafeCalls: [
          { from: "package", package: "node:test", name: ["describe", "it", "suite", "test"] },
        ],
      },
    ],
    "typescript/switch-exhaustiveness-check": [
      "error",
      { considerDefaultExhaustiveForUnions: true },
    ],
  },
});
