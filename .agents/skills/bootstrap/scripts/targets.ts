/** Deletes from the one place `from` starts through the first `through` after it, both included. */
interface Cut {
  readonly file: string;
  readonly from: string;
  readonly through: string;
}

/** Replaces the one `find`. */
interface Swap {
  readonly file: string;
  readonly find: string;
  readonly replace: string;
}

export type Edit = Cut | Swap;

export interface Target {
  /** Deleted whole. The first one tells whether the target is still here. */
  readonly paths: readonly string[];
  readonly edits: readonly Edit[];
  /** What to look for afterwards in prose, which no edit here touches. */
  readonly mentions: string;
}

const AUTH = "packages/service/src/auth/auth.ts";
const AUTH_CLIENT = "apps/web/src/lib/auth-client.ts";
const FLOWS = "scripts/e2e/flows.ts";
const LAYOUT = "apps/web/src/app/layout.tsx";
const LINT = "oxlint.config.ts";
const RELATIONS = "packages/db/src/drizzle-relations.ts";
const PROVISION = "scripts/bootstrap.ts";
const RUN = "scripts/e2e/run.ts";
const SCRIPT_ENV = "scripts/env.ts";
const SURFACES = "scripts/e2e/surfaces.ts";
const WORKSPACE = "pnpm-workspace.yaml";

const API_GUIDE = "/docs/architecture/api";

const cut = (file: string, from: string, through: string) =>
  ({ file, from, through }) satisfies Cut;

const swap = (file: string, find: string, replace: string) =>
  ({ file, find, replace }) satisfies Swap;

const drop = (file: string, text: string) => swap(file, text, "");

const flow = (name: string) => cut(FLOWS, `  "${name}": {\n`, "\n  },\n");

const script = (name: string) => cut("package.json", `    "${name}": "`, "\n");

const statement = (file: string, from: string) => cut(file, from, "\n};\n\n");

/**
 * What each word given to trim.ts removes. Only code and config are here, so the checks pass after
 * a trim. trim.test.ts fails when an edit no longer matches the repo: fix the edit in the same
 * commit. No edit may match text that another target removes, since any set of them can run.
 */
export const TARGETS = {
  bootstrap: {
    edits: [
      swap(".github/workflows/ci.yml", "branches: [main, single-tenant]", "branches: [main]"),
      cut("knip.json", `    ".": {`, "\n    },\n"),
      swap(PROVISION, "import { execSync, spawnSync }", "import { execSync }"),
      cut(PROVISION, "import { startedByAgent }", "\n\n"),
      swap(
        PROVISION,
        `const { yes = false } = parseArgs({ options: { yes: { type: "boolean" } } }).values;`,
        `parseArgs({ options: { yes: { type: "boolean" } } });`,
      ),
      cut(PROVISION, "const SKILL =", "\n\n"),
      cut(PROVISION, "const IS_WINDOWS =", "\n\n"),
      cut(PROVISION, "interface CodingAgent", "\n}\n\n"),
      cut(PROVISION, "const AGENTS:", "\n];\n\n"),
      cut(PROVISION, "const isPersonStartingAProject", ";\n\n"),
      cut(PROVISION, "const isInstalled", ";\n\n"),
      statement(PROVISION, "const openAgent"),
      cut(PROVISION, "if (isPersonStartingAProject()) {", "} else {\n"),
      swap(PROVISION, "  provision();\n}\n", "provision();\n"),
      cut(SCRIPT_ENV, "\n/** Whether Claude Code or Codex ran", ";\n"),
      drop("package.json", ` \\".agents/skills/bootstrap/scripts/*.test.ts\\"`),
      drop("tsconfig.json", `, ".agents/skills/bootstrap/scripts/**/*.ts"`),
    ],
    mentions: "skills/bootstrap|bootstrap`? skill|opens? \\[?claude|new project|single-tenant",
    paths: [
      ".agents/skills/bootstrap",
      ".agents/skills/single-tenant-sync",
      ".claude/skills/bootstrap",
      ".claude/skills/single-tenant-sync",
      "apps/web/vercel.json",
    ],
  },
  cli: {
    edits: [
      script("cli"),
      drop(LINT, `"apps/cli/**", `),
      flow("device-approve"),
      cut("packages/contract/package.json", `    "./command/command-sign-in"`, "\n"),
      cut(AUTH, "import { COMMAND_CLIENT_ID", "\n"),
      drop(AUTH, "  bearer,\n"),
      drop(AUTH, "      bearer(),\n"),
      drop(AUTH, "  deviceAuthorization,\n"),
      cut(AUTH, "      deviceAuthorization({", "\n      }),\n"),
      cut(AUTH, `        "/device/token"`, "\n"),
      drop(AUTH_CLIENT, "  deviceAuthorizationClient,\n"),
      drop(AUTH_CLIENT, "    deviceAuthorizationClient(),\n"),
      cut("packages/db/src/drizzle-schema-auth.ts", "export const deviceCode", "\n);\n\n"),
      cut(RELATIONS, "  deviceCode: {", "\n  },\n"),
      cut(RELATIONS, "    deviceCodes: ", "\n"),
    ],
    mentions: "apps/cli|init-cli|pnpm cli|command \\(cli|the command\\b|device",
    paths: ["apps/cli", "apps/web/src/app/(auth)/auth/device", "packages/contract/src/command"],
  },
  desktop: {
    edits: [
      script("dev:desktop"),
      drop(LINT, `"apps/desktop/**", `),
      drop(WORKSPACE, "  electron-winstaller: false\n"),
      cut(LAYOUT, "import { DesktopMenuListener }", "\n"),
      cut(LAYOUT, "import { DesktopUpdateBanner }", "\n"),
      drop(LAYOUT, "          <DesktopMenuListener />\n"),
      drop(LAYOUT, "          <DesktopUpdateBanner />\n"),
      flow("desktop-shell"),
      cut(FLOWS, "const updateStateSchema", "\n\n"),
      cut(SURFACES, "import { chmod, chown", "\n"),
      cut(SURFACES, "import { createRequire }", "\n"),
      cut(SURFACES, "import { tmpdir }", "\n"),
      swap(SURFACES, "import { _electron, chromium }", "import { chromium }"),
      cut(SURFACES, "import { z }", "\n"),
      cut(SURFACES, "const DESKTOP_DIR", "\n"),
      cut(SURFACES, "const DESKTOP_DEV_ORIGIN", "\n\n"),
      drop(SURFACES, ` | "desktop"`),
      drop(SURFACES, ", the Electron shell"),
      cut(SURFACES, "const electronBinary", ";\n\n"),
      cut(SURFACES, "const NOBODY", ";\n\n"),
      statement(SURFACES, "const unprivilegedElectron"),
      statement(SURFACES, "const forget"),
      statement(SURFACES, "const electronLauncher"),
      statement(SURFACES, "const openDesktop"),
      cut(SURFACES, `      case "desktop": {`, "\n      }\n\n"),
    ],
    mentions: "desktop|electron",
    paths: [
      "apps/desktop",
      "apps/web/src/components/desktop-menu-listener.tsx",
      "apps/web/src/components/desktop-update-banner.tsx",
      "apps/web/src/lib/desktop-bridge.ts",
    ],
  },
  docs: {
    edits: [
      swap(
        "apps/web/content/docs/meta.json",
        `"index", "overview", "architecture", "build", "launch", "scale"`,
        `"index"`,
      ),
      swap(
        "apps/web/src/app/(marketing)/page.tsx",
        "/docs/overview/agent-driven-development",
        "/docs",
      ),
      swap("apps/web/next.config.ts", API_GUIDE, "/docs"),
      swap("apps/web/src/app/.well-known/api-catalog/route.ts", API_GUIDE, "/docs"),
      swap("apps/web/src/orpc/openapi.ts", API_GUIDE, "/docs"),
      drop("apps/cli/src/device-sign-in.test.ts", `import { readFile } from "node:fs/promises";\n`),
      swap(
        "apps/cli/src/device-sign-in.test.ts",
        "awaitBearer, BY_CODE, SignInError",
        "awaitBearer, SignInError",
      ),
      cut(
        "apps/cli/src/device-sign-in.test.ts",
        `\ndescribe("the sign-in statechart in the docs"`,
        "\n});\n",
      ),
      swap(
        "apps/cli/src/device-sign-in.ts",
        "/** Each error code the device-token endpoint answers with, and what the command does next. */\nexport const BY_CODE",
        "const BY_CODE",
      ),
    ],
    mentions: "docs/(overview|architecture|build|launch|scale)\\b",
    paths: [
      "apps/web/content/docs/overview",
      "apps/web/content/docs/architecture",
      "apps/web/content/docs/build",
      "apps/web/content/docs/launch",
      "apps/web/content/docs/scale",
    ],
  },
  extension: {
    edits: [
      script("dev:extension"),
      drop(LINT, `"apps/extension/**", `),
      drop(LINT, `".wxt", `),
      drop(".oxfmtrc.json", `    ".wxt",\n`),
      drop(".gitignore", "# wxt\n.wxt/\n\n"),
      cut("knip.json", `    "apps/extension": {`, "\n    },\n"),
      flow("extension-popup"),
      statement(FLOWS, "const sameServerElsewhere"),
      cut(SURFACES, "const EXTENSION_DIR", "\n"),
      drop(SURFACES, ` | "extension"`),
      drop(SURFACES, ", or the extension in Chromium"),
      statement(SURFACES, "const openExtension"),
      cut(SURFACES, `      case "extension": {`, "\n      }\n\n"),
    ],
    mentions:
      "apps/extension|dev:extension|chrome|(browser|the|,) extension\\b|extension-popup|\\bwxt\\b",
    paths: ["apps/extension"],
  },
  mobile: {
    edits: [
      script("dev:mobile"),
      cut("package.json", `,\n    "e2e:android"`, `.ts"`),
      cut(WORKSPACE, "catalogs:\n", "\n\n"),
      cut(WORKSPACE, "# The Expo SDK pins these", "\n\n"),
      cut("packages/service/package.json", `    "@better-auth/expo"`, "\n"),
      cut(AUTH, "import { expo }", "\n"),
      drop(AUTH, `, "expo://"`),
      drop(AUTH, "      expo(),\n"),
      drop(LINT, `"apps/mobile/**", `),
      cut(LINT, `    {\n      files: ["apps/mobile/**"],\n`, "\n    },\n"),
      cut(LINT, `    {\n      files: ["apps/mobile/metro.config.cjs"]`, "\n    },\n"),
      drop(".oxfmtrc.json", `    ".expo",\n`),
      cut(".gitignore", "# expo\n", "\n\n"),
      drop(".vscode/extensions.json", `    "expo.vscode-expo-tools",\n`),
      cut("knip.json", `    "apps/mobile": {`, "\n    },\n"),
      drop("turbo.json", `,\n    "EXPO_PUBLIC_API_URL"`),
      cut(".env.example", "\n# Mobile production builds only", `# EXPO_PUBLIC_API_URL=""\n`),
      drop("packages/service/src/env.test.ts", `"EXPO_PUBLIC_API_URL", `),
      drop(SCRIPT_ENV, `import { homedir } from "node:os";\nimport path from "node:path";\n\n`),
      cut(SCRIPT_ENV, "\n/** The Android SDK", ";\n"),
      cut(SCRIPT_ENV, "\n/** This process's environment plus", ";\n"),
      flow("mobile-sign-in"),
      flow("mobile-todos"),
      cut(FLOWS, "import type { AndroidApp }", "\n"),
      cut(FLOWS, "/** What a mobile flow gets", "\n}\n\n"),
      cut(FLOWS, "interface MobileFlow extends", "\n}\n\n"),
      drop(FLOWS, " | MobileFlow"),
      cut(FLOWS, "const MOBILE_SIGN_IN", "\n\n"),
      cut(FLOWS, "const MOBILE_AUTH", "\n\n"),
      statement(FLOWS, "const signInOnMobile"),
      cut(RUN, `  if (flow.surface === "mobile") {`, "\n  }\n\n"),
      cut(SURFACES, "import { installAndroidApp }", "\n"),
      cut(SURFACES, "  let android:", "\n"),
      cut(SURFACES, "  const openMobile", "\n  };\n\n"),
      cut(SURFACES, "  const uninstallMobile", "\n  };\n\n"),
      drop(SURFACES, "    await Promise.allSettled([uninstallMobile()]);\n\n"),
      swap(SURFACES, "return { close, open, openMobile };", "return { close, open };"),
    ],
    mentions: "mobile|\\bexpo\\b|android|nativewind|react native|\\beas\\b",
    paths: [
      "apps/mobile",
      "scripts/e2e/adb.ts",
      "scripts/e2e/android-emulator.ts",
      "scripts/e2e/android-overlay",
      "scripts/e2e/android.ts",
      "scripts/e2e/ui-tree.ts",
    ],
  },
} satisfies Record<string, Target>;

export type TargetName = keyof typeof TARGETS;

interface Leftover {
  readonly of: readonly TargetName[];
  readonly edits: readonly Edit[];
}

/** Code that several targets share, removed with the last of them. */
export const LEFTOVERS: readonly Leftover[] = [
  {
    edits: [
      cut(".gitignore", "# electron-vite and wxt", "\n\n"),
      cut(SURFACES, "import { execFileSync }", "\n"),
      cut(SURFACES, "import path from", "\n"),
      cut(SURFACES, "const ROOT =", "\n"),
      statement(SURFACES, "const build ="),
      drop(SURFACES, "  const builds = new Map<string, true>();\n"),
      cut(SURFACES, "  const buildOnce", "\n  };\n\n"),
      drop(SURFACES, ", and each app built\n * once before its first flow"),
    ],
    of: ["desktop", "extension"],
  },
];
