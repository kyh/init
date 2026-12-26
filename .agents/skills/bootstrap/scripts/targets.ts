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
const AUTH_FORM = "apps/web/src/app/(auth)/_components/auth-form.tsx";
const FLOWS = "scripts/e2e/flows.ts";
const LAYOUT = "apps/web/src/app/layout.tsx";
const LLMS = "apps/web/src/lib/agent/llms-txt.ts";
const LLMS_TEST = "apps/web/src/lib/agent/llms-txt.test.ts";
const LINT = "oxlint.config.ts";
const MARKDOWN = "apps/web/src/lib/agent/markdown.ts";
const MARKDOWN_ROUTE = "apps/web/src/app/api/markdown/[[...slug]]/route.ts";
const MARKDOWN_TEST = "apps/web/src/lib/agent/markdown.test.ts";
const MOBILE_SIGN_IN = "apps/mobile/src/components/sign-in-form.tsx";
const OPENAPI = "apps/web/src/orpc/openapi.ts";
const OPENAPI_TEST = "apps/web/src/orpc/openapi.test.ts";
const RELATIONS = "packages/db/src/drizzle-relations.ts";
const ORGANIZATION_TEST = "packages/service/src/organization/organization-router.test.ts";
const PAGE_METADATA = "apps/web/src/lib/page-metadata.ts";
const PAGE_METADATA_TEST = "apps/web/src/lib/page-metadata.test.ts";
const PERMISSIONS = "packages/permissions/src/permissions.ts";
const PERMISSIONS_TEST = "packages/permissions/src/permissions.test.ts";
const PROVISION = "scripts/bootstrap.ts";
const RUN = "scripts/e2e/run.ts";
const SCHEMA = "packages/db/src/drizzle-schema.ts";
const SCHEMA_AUTH = "packages/db/src/drizzle-schema-auth.ts";
const SCRIPT_ENV = "scripts/env.ts";
const SIDEBAR = "apps/web/src/app/(dashboard)/_components/sidebar.tsx";
const SITEMAP = "apps/web/src/app/sitemap.ts";
const SOURCE = "apps/web/src/lib/source.ts";
const STRUCTURED = "apps/web/src/lib/agent/structured-data.ts";
const STRUCTURED_TEST = "apps/web/src/lib/agent/structured-data.test.ts";
const SURFACES = "scripts/e2e/surfaces.ts";
const WORKSPACE = "pnpm-workspace.yaml";

const API_GUIDE = "/docs/architecture/api";

const PREFETCHING = "  partialPrefetching: true,\n";

const HOME_REDIRECT = `  redirects: () => [{ destination: "/dashboard", permanent: false, source: "/" }],\n`;

const cut = (file: string, from: string, through: string) =>
  ({ file, from, through }) satisfies Cut;

const swap = (file: string, find: string, replace: string) =>
  ({ file, find, replace }) satisfies Swap;

const drop = (file: string, text: string) => swap(file, text, "");

const flow = (name: string) => cut(FLOWS, `  "${name}": {\n`, "\n  },\n");

const test = (file: string, title: string) => cut(file, `\n  test("${title}"`, "\n  });\n");

const script = (name: string) => cut("package.json", `    "${name}": "`, "\n");

const statement = (file: string, from: string) => cut(file, from, "\n};\n\n");

/**
 * What each word given to trim.ts removes. Only code and config are here, so the checks pass after
 * a trim. trim.test.ts fails when an edit no longer matches the repo: fix the edit in the same
 * commit. No edit may match text that another target removes, since any set of them can run.
 */
export const TARGETS = {
  billing: {
    edits: [
      cut(".env.example", "# Stripe billing", `# STRIPE_PRO_PRICE_ID=""\n\n`),
      cut("turbo.json", `    "STRIPE_SECRET_KEY"`, `"STRIPE_PRO_PRICE_ID",\n`),
      cut("apps/web/package.json", `    "@better-auth/stripe"`, "\n"),
      cut("packages/service/package.json", `    "@better-auth/stripe"`, "\n"),
      cut("packages/service/package.json", `    "stripe"`, "\n"),
      cut("packages/service/src/env.ts", "\n  STRIPE_PRO_PRICE_ID", 'SECRET: textOr(""),\n'),
      drop("packages/service/src/env.test.ts", `      STRIPE_SECRET_KEY: "",\n`),
      cut("packages/service/src/env.test.ts", "    assert.equal(blank.STRIPE_SECRET_KEY", "\n"),
      cut(AUTH, "import { stripe }", "\n"),
      cut(AUTH, "import { Stripe }", "\n"),
      cut(AUTH, "import { z }", "\n"),
      cut(AUTH, "import { closeOtherCheckouts", "\n"),
      swap(AUTH, "import { ac, roles, hasPermission }", "import { ac, roles }"),
      cut(AUTH, "const organizationCustomerSchema", "Everything but a test wants `getAuth`. */\n"),
      swap(
        AUTH,
        "export const createAuth = ({ proPriceId, stripeClient }: Billing) =>",
        "const createAuth = () =>",
      ),
      cut(AUTH, "  const closeCheckouts", "\n  };\n\n"),
      drop(AUTH, "after: keepOneCheckout(stripeClient), "),
      cut(AUTH, "        organizationHooks: {", "\n        },\n"),
      cut(AUTH, "      stripe({", "\n      }),\n"),
      cut(AUTH, `        "/subscription/list"`, "\n"),
      swap(
        AUTH,
        "createAuth({\n    proPriceId: env.STRIPE_PRO_PRICE_ID,\n    stripeClient: new Stripe(env.STRIPE_SECRET_KEY),\n  })",
        "createAuth()",
      ),
      cut(AUTH_CLIENT, "import { stripeClient }", "\n"),
      drop(AUTH_CLIENT, "    stripeClient({ subscription: true }),\n"),
      swap(
        SCHEMA_AUTH,
        `    role: text("role"),\n    stripeCustomerId: text("stripe_customer_id"),\n`,
        `    role: text("role"),\n`,
      ),
      cut(SCHEMA_AUTH, `  (table) => [index("user_stripeCustomerId_idx")`, "\n"),
      swap(
        SCHEMA_AUTH,
        `.notNull().unique(),\n    stripeCustomerId: text("stripe_customer_id"),\n`,
        ".notNull().unique(),\n",
      ),
      cut(SCHEMA_AUTH, `    index("organization_stripeCustomerId_idx")`, "\n"),
      cut(SCHEMA_AUTH, "export const subscription", "\n);\n\n"),
      ...["defaultStatements", "ownerAc.statements", "adminAc.statements"].map((granted) =>
        swap(PERMISSIONS, `...${granted},\n  billing: ["manage"],\n`, `...${granted},\n`),
      ),
      drop(PERMISSIONS, "  billing: [],\n"),
      drop(PERMISSIONS_TEST, `  { billing: ["manage"] },\n`),
      cut(PERMISSIONS_TEST, `\n  it("keeps billing from members"`, "\n  });\n"),
      cut(ORGANIZATION_TEST, "    const { stripeCustomerId: _private", "\n"),
      swap(ORGANIZATION_TEST, "result.organization, visible", "result.organization, acme"),
      cut(ORGANIZATION_TEST, "    const { stripeCustomerId: _acmeCustomer", "\n"),
      cut(ORGANIZATION_TEST, "    const { stripeCustomerId: _initechCustomer", "\n"),
      swap(ORGANIZATION_TEST, "[visibleAcme, visibleInitech]", "[acme, initech]"),
      drop(SIDEBAR, "  CreditCardIcon,\n"),
      cut(SIDEBAR, "  { exact: false, icon: CreditCardIcon", "\n"),
      cut(FLOWS, "  billing: {\n", "\n  },\n"),
    ],
    mentions: "billing|stripe|the subscription",
    paths: [
      "apps/web/src/app/(dashboard)/dashboard/[slug]/billing",
      "packages/service/src/auth/checkout.test.ts",
      "packages/service/src/auth/checkout.ts",
      "packages/service/src/auth/organization-billing.test.ts",
    ],
  },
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
      cut(SCHEMA_AUTH, "export const deviceCode", "\n);\n\n"),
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
      swap(OPENAPI, API_GUIDE, "/docs"),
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
  marketing: {
    edits: [
      swap("apps/web/next.config.ts", PREFETCHING, PREFETCHING + HOME_REDIRECT),
      cut(FLOWS, `      await page.locator("a[href='/auth/login']")`, "\n"),
      cut(AUTH_FORM, "import Link from", "\n"),
      cut(AUTH_FORM, `      <p className="text-muted-foreground text-center text-xs`, "</p>\n"),
      cut(MOBILE_SIGN_IN, "import { openBrowserAsync }", "\n"),
      cut(MOBILE_SIGN_IN, "import { getBaseUrl }", "\n"),
      cut(MOBILE_SIGN_IN, "const PageLink", ");\n\n"),
      cut(
        MOBILE_SIGN_IN,
        `      <Text className="text-muted-foreground text-center text-xs">`,
        "      </Text>\n",
      ),
      swap(SOURCE, "defineCollections, defineDocs", "defineDocs"),
      cut(SOURCE, "\nimport { renderSitePageMarkdown }", "\n"),
      cut(SOURCE, "const pages = defineCollections", "});\n\n"),
      cut(SOURCE, "\nconst sitePageSource", "  });\n"),
      swap(SITEMAP, "sitePageLinks, source", "source"),
      cut(SITEMAP, "  const lastModified", "\n\n"),
      cut(SITEMAP, `    {\n      changeFrequency: "weekly",`, "    },\n"),
      cut(SITEMAP, "    ...sitePageLinks()", "    })),\n"),
      cut(PAGE_METADATA, "/**\n * A marketing page's share card", "\n};\n\n"),
      swap(PAGE_METADATA_TEST, "pageMetadata, sitePageImage", "pageMetadata"),
      test(PAGE_METADATA_TEST, "a marketing page's card lives under /og/pages"),
      swap("apps/web/src/app/llms.txt/route.ts", "sitePageLinks, source", "source"),
      swap("apps/web/src/app/llms.txt/route.ts", "docs, sitePageLinks()", "docs"),
      cut(LLMS, "import type { PageLink }", "\n"),
      drop(LLMS, ", pages: PageLink[]"),
      cut(LLMS, "    ...pages.map(", "\n"),
      cut(LLMS_TEST, "const pages = ", "}));\n\n"),
      swap(LLMS_TEST, " }], pages);", " }]);"),
      test(LLMS_TEST, "lists every site page it is given"),
      cut(MARKDOWN, "/** A page as an index lists it", "export "),
      cut(MARKDOWN, "export const renderHomeMarkdown", "\n  ]);\n\n"),
      cut(MARKDOWN, "/** A site page as Markdown", "]);\n\n"),
      swap(
        MARKDOWN_TEST,
        "renderHomeMarkdown, renderNotFoundMarkdown, renderSitePageMarkdown",
        "renderNotFoundMarkdown",
      ),
      cut(MARKDOWN_TEST, "const pages = ", "}));\n\n"),
      cut(MARKDOWN_TEST, `describe("renderHomeMarkdown"`, "\n});\n\n"),
      cut(MARKDOWN_TEST, `\ndescribe("renderSitePageMarkdown"`, "\n});\n"),
      swap(MARKDOWN_ROUTE, "renderHomeMarkdown, renderNotFound", "renderNotFound"),
      swap(
        MARKDOWN_ROUTE,
        "findSitePage, getLLMText, getSitePageText, sitePageLinks, source",
        "getLLMText, source",
      ),
      cut(MARKDOWN_ROUTE, "  if (slug.length === 0) {", "\n  }\n\n"),
      swap(
        MARKDOWN_ROUTE,
        `if (slug[0] === "docs") {\n    const page = source.getPage(slug.slice(1));`,
        `const page = slug[0] === "docs" ? source.getPage(slug.slice(1)) : undefined;`,
      ),
      cut(MARKDOWN_ROUTE, "\n  }\n\n  const sitePage", ": undefined;"),
      swap(
        STRUCTURED,
        "import type { Graph, Organization, QuantitativeValue, VideoObject }",
        "import type { Graph }",
      ),
      cut(STRUCTURED, "const ORGANIZATION_ID", "  }) satisfies Graph;\n\n"),
      cut(STRUCTURED, "        isPartOf:", "\n"),
      swap(
        STRUCTURED,
        `mainEntityOfPage: url,\n        publisher: { "@id": ORGANIZATION_ID },\n`,
        "mainEntityOfPage: url,\n",
      ),
      drop(STRUCTURED_TEST, "  buildHomeGraph,\n"),
      drop(STRUCTURED_TEST, "  buildOrganization,\n"),
      drop(STRUCTURED_TEST, "  buildVideoObject,\n"),
      cut(STRUCTURED_TEST, `describe("buildOrganization"`, "\n});\n\n"),
      cut(STRUCTURED_TEST, `describe("buildHomeGraph"`, "\n});\n\n"),
      cut(STRUCTURED_TEST, `describe("buildVideoObject"`, "\n});\n\n"),
      drop(OPENAPI, "; \\`waitlist.join\\` is public"),
      swap(
        OPENAPI,
        `contact: { email: siteConfig.email, url: \`\${siteConfig.url}/contact\` }`,
        "contact: { email: siteConfig.email }",
      ),
      cut(OPENAPI, "        termsOfService:", "\n"),
      cut(OPENAPI, `        { description: "Pre-launch email signups`, "\n"),
      cut(OPENAPI_TEST, "    termsOfService: z", "\n"),
      cut(OPENAPI_TEST, `  test("links the terms of use"`, "\n  });\n\n"),
      swap(OPENAPI_TEST, "every operation except waitlist.join", "every operation"),
      swap(OPENAPI_TEST, `["post /waitlist/join"]`, "[]"),
      cut("apps/web/src/app/api/v1/[[...rest]]/route.test.ts", `      "/waitlist/join"`, "\n"),
      cut("packages/contract/src/index.ts", "import { waitlistContract }", "\n"),
      cut("packages/contract/src/index.ts", "  waitlist: ", "\n"),
      cut("packages/contract/package.json", `,\n    "./waitlist/waitlist-schema"`, `.ts"`),
      cut("packages/service/src/root-router.ts", "import { waitlistRouter }", "\n"),
      cut("packages/service/src/root-router.ts", "  waitlist: ", "\n"),
      swap(SCHEMA, "import { organization, user }", "import { organization }"),
      cut(SCHEMA, "export const waitlist", "\n);\n\n"),
      cut(RELATIONS, "  waitlist: {", "\n  },\n"),
    ],
    mentions:
      "marketing|waitlist|home ?page|landing page|\\blegal|privacy|terms of use|terms\\.mdx|content/pages|trust pages?|site[- ]?pages?",
    paths: [
      "apps/web/src/app/(marketing)",
      "apps/web/content/pages",
      "apps/web/src/app/og/pages",
      "apps/web/src/lib/site-pages.test.ts",
      "packages/contract/src/waitlist",
      "packages/service/src/waitlist",
    ],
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
    edits: [drop(AUTH, "      customRules: {\n      },\n")],
    of: ["billing", "cli"],
  },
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
