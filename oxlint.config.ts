import { defineConfig } from "oxlint";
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
  message:
    "@repo/contract ships to browsers and React Native. Node built-ins belong in @repo/service.",
};

export default defineConfig({
  extends: [core, react, antiSlop, landmines],
  jsPlugins: [...landmines.jsPlugins, "./scripts/lint/init-plugin.ts"],
  options: { denyWarnings: true, reportUnusedDisableDirectives: "error", typeAware: true },
  ignorePatterns: [...core.ignorePatterns, ".wxt", ".source", ".claude", ".codex", ".agents"],
  overrides: [
    {
      files: ["**/env.ts"],
      rules: { "node/no-process-env": "off" },
    },
    { files: ["apps/web/**"], plugins: next.plugins, rules: next.rules },
    {
      files: ["apps/web/**", "apps/cli/**", "packages/permissions/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase] }] },
    },
    {
      files: ["apps/mobile/**", "apps/extension/**", "apps/desktop/**", "packages/ui/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [noDatabase, noService] }] },
    },
    {
      files: ["apps/mobile/**"],
      rules: { "import/extensions": "off" },
    },
    {
      files: ["packages/db/src/**"],
      rules: { "init/rls-tables": "error" },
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
    {
      files: ["apps/mobile/metro.config.cjs"],
      rules: {
        "typescript/no-unsafe-argument": "off",
        "typescript/no-unsafe-assignment": "off",
        "typescript/no-unsafe-call": "off",
        "typescript/no-unsafe-member-access": "off",
      },
    },
  ],
  rules: {
    "anti-slop/require-safety-comment-for-type-assertion": "off",
    "import/extensions": ["error", "always", { checkTypeImports: true, ignorePackages: true }],
    "init/name-organization": "error",
    "init/no-auth-fetch-options": "error",
    "init/no-server-actions": "error",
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
