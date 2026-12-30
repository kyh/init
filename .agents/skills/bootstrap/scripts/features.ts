export interface Feature {
  /** Its own folders and files. A project without the feature doesn't get them. */
  readonly owns: readonly string[];
  /** The features it can't do without. */
  readonly needs?: readonly string[];
  /** What it adds, as the question to the user. */
  readonly adds: string;
  /** When to suggest it. */
  readonly suggest: string;
  /** Matches lines about it: a project without it has none. */
  readonly words: string;
  /** Rewrites paths, in file names and in text, when it is off. */
  readonly moves?: Readonly<Record<string, string>>;
}

const DASHBOARD = "apps/web/src/app/(dashboard)/dashboard/[slug]";

const AUTH = "packages/service/src/auth";

const AGENT = "apps/web/src/lib/agent";

const DEFINED = {
  billing: {
    adds: "Stripe subscriptions: a plan page, one Pro plan and its webhook",
    owns: [
      `${DASHBOARD}/billing`,
      "packages/contract/src/billing",
      `${AUTH}/checkout.test.ts`,
      `${AUTH}/checkout.ts`,
      `${AUTH}/organization-billing.test.ts`,
      "packages/service/src/billing",
      "packages/service/src/test-support/stripe.test-utils.ts",
    ],
    suggest: "only if they charge at launch",
    words: "\\bbilling|stripe|the subscription",
  },
  cli: {
    adds: "a command for the shell that signs in and calls every procedure",
    owns: ["apps/cli", "apps/web/src/app/(auth)/auth/device", "packages/contract/src/command"],
    suggest: "only if developers or scripts are among its users",
    words: "apps/cli|init-cli|pnpm cli|command \\(cli|device[- ](sign|auth|code)|auth/device",
  },
  desktop: {
    adds: "an Electron app for macOS and Windows, around the web app",
    owns: [
      "apps/desktop",
      "apps/web/src/components/desktop-menu-listener.tsx",
      "apps/web/src/components/desktop-update-banner.tsx",
      "apps/web/src/lib/desktop-bridge.ts",
    ],
    suggest: "only if they ask for it",
    words: "\\bdesktop\\b|\\belectron\\b",
  },
  docs: {
    adds: "a docs site at /docs, with search, starting from one empty page",
    owns: [
      "apps/web/src/app/(docs)",
      "apps/web/content/docs",
      "apps/web/src/app/api/search",
      "apps/web/src/app/og/docs",
      `${AGENT}/docs-tools.ts`,
      `${AGENT}/mcp-docs.test.ts`,
      `${AGENT}/mcp-docs.ts`,
      "apps/web/src/mdx-components.tsx",
    ],
    suggest: "if its users or developers will read docs",
    words:
      "docs site|docs tools?\\b|docs_(get|search)|content/docs|og/docs|(?<![\\w./-])/docs\\b|fumadocs-ui",
  },
  extension: {
    adds: "a Chrome extension (WXT)",
    owns: ["apps/extension"],
    suggest: "only if they ask for it",
    words:
      "apps/extension|dev:extension|chrome extension|browser extension|extension-popup|\\bwxt\\b",
  },
  "init-docs": {
    adds: "init's own docs pages as a base for the docs site, in place of the empty page",
    needs: ["docs", "organizations"],
    owns: ["overview", "architecture", "build", "launch", "scale"].map(
      (section) => `apps/web/content/docs/${section}`,
    ),
    suggest: "rarely: every page then needs a rewrite",
    words: "docs/(overview|architecture|build|launch|scale)\\b",
  },
  legal: {
    adds: "terms and a privacy policy, linked from sign-in, to rewrite before launch",
    owns: [
      "apps/web/src/app/(legal)",
      "apps/web/content/pages/privacy.mdx",
      "apps/web/content/pages/terms.mdx",
      "apps/web/src/lib/legal-pages.test.ts",
    ],
    suggest: "if anyone outside their own team will sign up",
    words: "\\blegal|privacy|terms of use|terms\\.mdx",
  },
  marketing: {
    adds: "a home page with a waitlist, and the about and contact pages. Without it, / opens the dashboard",
    owns: [
      "apps/web/src/app/(marketing)",
      "apps/web/content/pages/about.mdx",
      "apps/web/content/pages/contact.mdx",
      "apps/web/public/og/og.mp4",
      "apps/web/scripts/og-video",
      "apps/web/src/lib/site-pages.test.ts",
      "packages/contract/src/waitlist",
      "packages/service/src/waitlist",
    ],
    suggest: "if strangers should find it, not for an internal tool",
    words: "marketing|waitlist|landing page|about\\.mdx|og[-:]?video",
  },
  mcp: {
    adds: "an MCP server at /mcp: Claude, ChatGPT and other AI apps sign a person in and act for them",
    owns: [
      "apps/web/src/app/mcp",
      "apps/web/src/app/.well-known/[...path]",
      "apps/web/src/app/(auth)/auth/consent",
      "apps/web/src/app/(auth)/_components/search-of.test.ts",
      "apps/web/src/app/(auth)/_components/search-of.ts",
      "apps/web/src/app/(dashboard)/dashboard/account/_components/connected-apps.tsx",
      `${AGENT}/contract-tools.test.ts`,
      `${AGENT}/contract-tools.ts`,
      `${AGENT}/docs-tools.ts`,
      `${AGENT}/mcp-arguments.test.ts`,
      `${AGENT}/mcp-arguments.ts`,
      `${AGENT}/mcp-docs.test.ts`,
      `${AGENT}/mcp-docs.ts`,
      `${AGENT}/mcp-guidance.test.ts`,
      `${AGENT}/mcp-guidance.ts`,
      `${AGENT}/mcp-instructions.ts`,
      `${AGENT}/mcp-parity.test.ts`,
      `${AGENT}/mcp-sign-in.test.ts`,
      `${AGENT}/mcp-sign-in.ts`,
      `${AGENT}/tool-interceptors.ts`,
      "apps/web/src/test-support/mcp.test-utils.ts",
      "packages/contract/src/connection",
      "packages/service/src/connection",
      "scripts/mcp-conformance.ts",
      "scripts/mcp-sign-in.ts",
    ],
    suggest: "if people would use it from an AI app",
    words: "(?<![-.])\\bmcp\\b|connected apps?|connect an app|apps you connected|auth/consent",
  },
  mobile: {
    adds: "an Expo app for iOS and Android",
    owns: [
      "apps/mobile",
      "scripts/e2e/adb.ts",
      "scripts/e2e/android-emulator.ts",
      "scripts/e2e/android-overlay",
      "scripts/e2e/android.ts",
      "scripts/e2e/ui-tree.ts",
    ],
    suggest: "only if they ask for it",
    words: "(?<!apple-)\\bmobile|\\bexpo\\b|android|nativewind|react native|\\beas\\b",
  },
  organizations: {
    adds: "shared data: people work in organizations, with roles and invitations. Without it, each person has their own data",
    moves: { "<dashboard>": "/dashboard", "dashboard/[slug]": "dashboard" },
    owns: [
      `${DASHBOARD}/_components`,
      `${DASHBOARD}/members`,
      `${DASHBOARD}/settings`,
      "apps/web/src/app/(auth)/auth/invitation",
      "apps/web/src/app/(dashboard)/_components/organization-menu.tsx",
      "apps/web/src/app/(dashboard)/dashboard/route.ts",
      "packages/contract/src/invitation",
      "packages/contract/src/member",
      "packages/contract/src/organization",
      "packages/permissions/src/permissions.test.ts",
      "packages/permissions/src/permissions.ts",
      "packages/permissions/src/slug.test.ts",
      "packages/permissions/src/slug.ts",
      `${AUTH}/auth-active-organization.test.ts`,
      `${AUTH}/auth-schema.test.ts`,
      `${AUTH}/auth-schema.ts`,
      `${AUTH}/organization-billing.test.ts`,
      `${AUTH}/orpc-middleware.test.ts`,
      `${AUTH}/personal-organization.test.ts`,
      `${AUTH}/utils.test.ts`,
      `${AUTH}/utils.ts`,
      "packages/service/src/invitation",
      "packages/service/src/member",
      "packages/service/src/organization",
      "packages/service/src/test-support/organization.test-utils.ts",
    ],
    suggest: "if teams share data. Adding it later means moving every row to an owner",
    words: "organi[sz]ation|invitation|tenan(t|cy)|\\bslug\\b.*\\borg",
  },
} satisfies Record<string, Feature>;

export type FeatureName = keyof typeof DEFINED;

/**
 * What a project made from init can have. A feature's code is in the paths it owns here, and in
 * lines marked `if: <name>` everywhere else. Its variants for a project without it are in
 * `without/<name>/`. `references/features.md` has the rules.
 */
export const FEATURES: Readonly<Record<FeatureName, Feature>> = DEFINED;

export const isFeature = (name: string): name is FeatureName => Object.hasOwn(FEATURES, name);

export const FEATURE_NAMES = Object.keys(FEATURES).filter(isFeature);

/** Files of several features: a project gets them when `when` holds. `init` is init itself, never a project. */
export const SHARED: readonly { readonly paths: readonly string[]; readonly when: string }[] = [
  {
    paths: [".agents/skills/bootstrap", ".claude/skills/bootstrap"],
    when: "init",
  },
  {
    paths: [`${AUTH}/as-caller.ts`, "packages/service/src/limit-calls.ts"],
    when: "billing or organizations",
  },
  { paths: ["apps/web/src/lib/format.ts"], when: "billing or mcp or organizations" },
  {
    paths: ["apps/web/src/app/og/pages", "apps/web/src/components/site-page-view.tsx"],
    when: "legal or marketing",
  },
  {
    paths: [`${AGENT}/structured-data.test.ts`, `${AGENT}/structured-data.ts`],
    when: "docs or marketing",
  },
  {
    paths: [
      `${AGENT}/accept.test.ts`,
      `${AGENT}/accept.ts`,
      `${AGENT}/llms-txt.test.ts`,
      `${AGENT}/llms-txt.ts`,
      `${AGENT}/markdown.test.ts`,
      `${AGENT}/markdown.ts`,
      "apps/web/src/app/api/markdown",
      "apps/web/src/app/llms.txt",
      "apps/web/src/app/og",
      "apps/web/src/app/sitemap.ts",
      "apps/web/src/lib/source.ts",
    ],
    when: "docs or legal or marketing",
  },
];

interface JsonRule {
  readonly at: readonly string[];
  readonly file: string;
  /** What a project has there instead. */
  readonly otherwise?: string;
  readonly when: string;
}

const rules = (file: string, when: string, ...paths: readonly (readonly string[])[]) =>
  paths.map((at) => ({ at, file, when }) satisfies JsonRule);

const WEB = "apps/web/package.json";
const SERVICE = "packages/service/package.json";
const CONTRACT = "packages/contract/package.json";
const PAGES = "docs or legal or marketing";

/** JSON can't carry marks, so its keys and list items are here: each stays when `when` holds. */
export const JSON_RULES: readonly JsonRule[] = [
  {
    at: ["scripts", "bootstrap"],
    file: "package.json",
    otherwise: "node scripts/bootstrap.ts",
    when: "init",
  },
  { at: ["scripts", "test"], file: "package.json", otherwise: "turbo run test", when: "init" },
  ...rules(
    "package.json",
    "init",
    ["scripts", "teardown"],
    ["devDependencies", "@inquirer/prompts"],
  ),
  ...rules("tsconfig.json", "init", ["include", ".agents/skills/bootstrap/scripts/**/*.ts"]),
  ...rules("knip.json", "init", ["workspaces", "."], ["ignoreFiles"]),
  ...rules(".claude/settings.json", "init", ["permissions", "ask"]),
  ...rules("package.json", "cli", ["scripts", "cli"]),
  ...rules(CONTRACT, "cli", ["exports", "./command/command-sign-in"]),
  ...rules("package.json", "desktop", ["scripts", "dev:desktop"]),
  ...rules("package.json", "extension", ["scripts", "dev:extension"]),
  ...rules("knip.json", "extension", ["workspaces", "apps/extension"]),
  ...rules(".oxfmtrc.json", "extension", ["ignorePatterns", ".wxt"]),
  ...rules("package.json", "mobile", ["scripts", "dev:mobile"], ["scripts", "e2e:android"]),
  ...rules("knip.json", "mobile", ["workspaces", "apps/mobile"]),
  ...rules("turbo.json", "mobile", ["globalEnv", "EXPO_PUBLIC_API_URL"]),
  ...rules(".oxfmtrc.json", "mobile", ["ignorePatterns", ".expo"]),
  ...rules(".vscode/extensions.json", "mobile", ["recommendations", "expo.vscode-expo-tools"]),
  ...rules(SERVICE, "mobile", ["dependencies", "@better-auth/expo"]),
  ...rules(
    "turbo.json",
    "billing",
    ["globalEnv", "STRIPE_SECRET_KEY"],
    ["globalEnv", "STRIPE_WEBHOOK_SECRET"],
    ["globalEnv", "STRIPE_PRO_PRICE_ID"],
  ),
  ...rules(SERVICE, "billing", ["dependencies", "@better-auth/stripe"], ["dependencies", "stripe"]),
  ...rules(
    WEB,
    "marketing",
    ["scripts", "og:video"],
    ["devDependencies", "playwright-core"],
    ["devDependencies", "postcss"],
  ),
  ...rules("knip.json", "marketing", ["ignoreBinaries"]),
  ...rules(CONTRACT, "marketing", ["exports", "./waitlist/waitlist-schema"]),
  ...rules(
    WEB,
    "mcp",
    ["dependencies", "@better-auth/mcp"],
    ["dependencies", "@better-auth/oauth-provider"],
    ["dependencies", "@modelcontextprotocol/server"],
    ["dependencies", "@orpc/mcp"],
  ),
  ...rules(
    SERVICE,
    "mcp",
    ["dependencies", "@better-auth/cimd"],
    ["dependencies", "@better-auth/mcp"],
  ),
  ...rules(WEB, "docs", ["dependencies", "fumadocs-ui"]),
  ...rules(WEB, "docs or marketing", ["devDependencies", "schema-dts"]),
  ...rules(
    WEB,
    PAGES,
    ["dependencies", "fumadocs-core"],
    ["dependencies", "fumadocs-mdx"],
    ["dependencies", "negotiator"],
    ["devDependencies", "@types/mdx"],
    ["devDependencies", "@types/negotiator"],
  ),
  ...rules(
    "apps/web/content/docs/meta.json",
    "init-docs",
    ["pages", "overview"],
    ["pages", "architecture"],
    ["pages", "build"],
    ["pages", "launch"],
    ["pages", "scale"],
  ),
  ...rules(CONTRACT, "organizations", ["exports", "./organization/organization-schema"]),
  ...rules(SERVICE, "organizations", ["dependencies", "@repo/permissions"]),
  ...rules(
    "packages/permissions/package.json",
    "organizations",
    ["dependencies", "better-auth"],
    ["devDependencies", "fast-check"],
    ["exports", "."],
    ["exports", "./slug"],
  ),
  ...rules(WEB, "organizations", ["dependencies", "@tanstack/react-table"]),
];
