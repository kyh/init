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
  /** What to look for afterwards in prose that no edit here removes. */
  readonly mentions: string;
}

const AGENTS = "AGENTS.md";
const AUTH = "packages/service/src/auth/auth.ts";
const AUTH_CLIENT = "apps/web/src/lib/auth-client.ts";
const AUTH_FORM = "apps/web/src/app/(auth)/_components/auth-form.tsx";
const BASE = "packages/contract/src/base.ts";
const CI = ".github/workflows/ci.yml";
const CONTRACT = "packages/contract/src/index.ts";
const DOCS = "apps/web/content/docs/overview";
const ENV_EXAMPLE = ".env.example";
const FLOWS = "scripts/e2e/flows.ts";
const FOOTER = "apps/web/src/app/(marketing)/_components/footer.tsx";
const LAYOUT = "apps/web/src/app/layout.tsx";
const LLMS = "apps/web/src/lib/agent/llms-txt.ts";
const LLMS_TEST = "apps/web/src/lib/agent/llms-txt.test.ts";
const LEGAL_LAYOUT = "apps/web/src/app/(legal)/layout.tsx";
const LINT = "oxlint.config.ts";
const MARKDOWN = "apps/web/src/lib/agent/markdown.ts";
const MARKDOWN_ROUTE = "apps/web/src/app/api/markdown/[[...slug]]/route.ts";
const MARKDOWN_TEST = "apps/web/src/lib/agent/markdown.test.ts";
const MCP = "apps/web/src/lib/agent/mcp-docs.ts";
const CONTRACT_TOOLS = "apps/web/src/lib/agent/contract-tools.ts";
const CONTRACT_TOOLS_TEST = "apps/web/src/lib/agent/contract-tools.test.ts";
const MOBILE_PARITY_TEST = "apps/mobile/src/surface-parity.test.ts";
const MOBILE_SIGN_IN = "apps/mobile/src/components/sign-in-form.tsx";
const OG_PAGES = "apps/web/src/app/og/pages/[...slug]/route.tsx";
const OPENAPI = "apps/web/src/orpc/openapi.ts";
const OPENAPI_TEST = "apps/web/src/orpc/openapi.test.ts";
const RELATIONS = "packages/db/src/drizzle-relations.ts";
const ORGANIZATION_TEST = "packages/service/src/organization/organization-router.test.ts";
const PAGE_METADATA = "apps/web/src/lib/page-metadata.ts";
const PAGE_METADATA_TEST = "apps/web/src/lib/page-metadata.test.ts";
const PERMISSIONS = "packages/permissions/src/permissions.ts";
const PERMISSIONS_TEST = "packages/permissions/src/permissions.test.ts";
const PRACTICES_BETTER_AUTH = ".agents/skills/practices-better-auth/SKILL.md";
const PRACTICES_DEVELOPMENT = ".agents/skills/practices-development/SKILL.md";
const PRACTICES_NEXTJS = ".agents/skills/practices-nextjs/SKILL.md";
const PRACTICES_TESTING = ".agents/skills/practices-testing/SKILL.md";
const PRACTICES_TOOLING = ".agents/skills/practices-tooling/SKILL.md";
const PRACTICES_UI = ".agents/skills/practices-ui/SKILL.md";
const ROOT_ROUTER = "packages/service/src/root-router.ts";
const RUN = "scripts/e2e/run.ts";
const SCHEMA = "packages/db/src/drizzle-schema.ts";
const SCHEMA_AUTH = "packages/db/src/drizzle-schema-auth.ts";
const SCRIPT_ENV = "scripts/env.ts";
const SIDEBAR = "apps/web/src/app/(dashboard)/_components/sidebar.tsx";
const SITEMAP = "apps/web/src/app/sitemap.ts";
const SITE_PAGES_TEST = "apps/web/src/lib/site-pages.test.ts";
const SOURCE = "apps/web/src/lib/source.ts";
const STRUCTURED = "apps/web/src/lib/agent/structured-data.ts";
const STRUCTURED_TEST = "apps/web/src/lib/agent/structured-data.test.ts";
const SURFACES = "scripts/e2e/surfaces.ts";
const WEB_PARITY_TEST = "apps/web/src/surface-parity.test.ts";
const WORKSPACE = "pnpm-workspace.yaml";

const API_GUIDE = "/docs/architecture/api";

const SAME_TEXT =
  "The same text in every kyh repo: change it in `kyh/init` first, then copy it out.";

const PROVISION = "pnpm bootstrap --yes  # Provision DB + .env + schema + seed\n";

const DESCRIPTION = `\${siteConfig.description}`;

const PREFETCHING = "  partialPrefetching: true,\n";

const HOME_REDIRECT = `  redirects: () => [{ destination: "/dashboard", permanent: false, source: "/" }],\n`;

const SHARED_LAYOUT = `import MarketingLayout from "#/app/(marketing)/layout.tsx";

const Layout = (props: LayoutProps<"/">) => <MarketingLayout {...props} />;
`;

const PLAIN_LAYOUT = `import Link from "next/link";
import { Logo } from "@repo/ui/components/logo";

const Layout = (props: LayoutProps<"/">) => (
  <main>
    <div className="mx-auto max-w-7xl px-8 pt-8">
      <Link className="-ml-2 inline-block" href="/">
        <Logo className="size-10" />
      </Link>
    </div>
    {props.children}
  </main>
);
`;

const cut = (file: string, from: string, through: string) =>
  ({ file, from, through }) satisfies Cut;

const swap = (file: string, find: string, replace: string) =>
  ({ file, find, replace }) satisfies Swap;

const drop = (file: string, text: string) => swap(file, text, "");

const flow = (name: string) => cut(FLOWS, `  "${name}": {\n`, "\n  },\n");

const test = (file: string, title: string) => cut(file, `\n  test("${title}"`, "\n  });\n");

const script = (name: string) => cut("package.json", `    "${name}": "`, "\n");

const footerItem = (page: string) =>
  `            <li className="sr-only">\n              <Link href="/${page}"`;

const statement = (file: string, from: string) => cut(file, from, "\n};\n\n");

/**
 * What each word given to trim.ts removes: its code and config, so the checks pass after a trim,
 * and the lines of AGENTS.md and the skills that are about it alone. trim-repo.test.ts fails when an edit no longer matches the repo: fix the edit in the same
 * commit. No edit may match text that another target removes, since any set of them can run.
 */
export const TARGETS = {
  billing: {
    edits: [
      cut(PRACTICES_BETTER_AUTH, "- The organization is the Stripe customer", "\n"),
      cut(PRACTICES_BETTER_AUTH, "- One organization has one payable checkout", "\n"),
      cut(".env.example", "# Stripe billing", `# STRIPE_PRO_PRICE_ID=""\n\n`),
      cut("turbo.json", `    "STRIPE_SECRET_KEY"`, `"STRIPE_PRO_PRICE_ID",\n`),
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
      swap(
        AUTH,
        "createAuth({\n    proPriceId: env.STRIPE_PRO_PRICE_ID,\n    stripeClient: new Stripe(env.STRIPE_SECRET_KEY),\n  })",
        "createAuth()",
      ),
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
      cut(CONTRACT, "import { billingContract }", "\n"),
      cut(CONTRACT, "  billing: ", "\n"),
      cut(ROOT_ROUTER, "import { billingRouter }", "\n"),
      cut(ROOT_ROUTER, "  billing: ", "\n"),
      cut(MOBILE_PARITY_TEST, `    "billing.get"`, "\n"),
      cut(MOBILE_PARITY_TEST, `    "billing.portal"`, "\n"),
      cut(MOBILE_PARITY_TEST, `    "billing.upgrade"`, "\n"),
      cut(CONTRACT_TOOLS, "  billing_get: ", "\n"),
      cut(CONTRACT_TOOLS, "  billing_portal: ", "\n"),
      cut(CONTRACT_TOOLS, "  billing_upgrade: ", "\n"),
      cut(OPENAPI, `        { description: "The organization's plan`, "\n"),
    ],
    mentions: "billing|stripe|the subscription",
    paths: [
      "apps/web/src/app/(dashboard)/dashboard/[slug]/billing",
      "packages/service/src/auth/checkout.test.ts",
      "packages/service/src/auth/checkout.ts",
      "packages/service/src/auth/organization-billing.test.ts",
      "packages/service/src/billing",
      "packages/service/src/test-support/stripe.test-utils.ts",
      "packages/contract/src/billing",
    ],
  },
  bootstrap: {
    edits: [
      cut("knip.json", `    ".": {`, "\n    },\n"),
      swap(
        "package.json",
        "node .agents/skills/bootstrap/scripts/bootstrap.ts",
        "node scripts/bootstrap.ts",
      ),
      drop("package.json", ` && node --test \\".agents/skills/bootstrap/scripts/*.test.ts\\"`),
      drop("tsconfig.json", `, ".agents/skills/bootstrap/scripts/**/*.ts"`),
    ],
    mentions: "skills/bootstrap|bootstrap`? skill|opens? \\[?claude|new project",
    paths: [".agents/skills/bootstrap", ".claude/skills/bootstrap"],
  },
  cli: {
    edits: [
      cut(AGENTS, "- **Command** (CLI)", "\n"),
      cut(AGENTS, "  cli/ ", "\n"),
      cut(AGENTS, "- `apps/cli`:", "\n"),
      cut(PRACTICES_BETTER_AUTH, "- The command signs in by device authorization", "\n"),
      drop(PRACTICES_TESTING, "`apps/cli/src/device-sign-in.test.ts`, "),
      script("cli"),
      drop(LINT, `"apps/cli/**", `),
      flow("device-approve"),
      cut("packages/contract/package.json", `    "./command/command-sign-in"`, "\n"),
      cut(AUTH, "import { COMMAND_CLIENT_ID", "\n"),
      drop(AUTH, "  bearer,\n"),
      drop(AUTH, "      bearer(),\n"),
      drop(AUTH, "  deviceAuthorization,\n"),
      cut(AUTH, "      deviceAuthorization({", "\n      }),\n"),
      cut(AUTH, `        "/device/token": `, "\n"),
      drop(BASE, ", { bearer: [] }"),
      cut(OPENAPI, "          bearer: {", "\n          },\n"),
      drop(OPENAPI, ", or its token as \\`Authorization: Bearer <token>\\`"),
      drop(AUTH_CLIENT, "  deviceAuthorizationClient,\n"),
      drop(AUTH_CLIENT, "    deviceAuthorizationClient(),\n"),
      cut(WEB_PARITY_TEST, `    "authClient.device":`, `"authClient.device.deny": SIGNING_IN,\n`),
      cut(SCHEMA_AUTH, "export const deviceCode", "\n);\n\n"),
      cut(RELATIONS, "  deviceCode: {", "\n  },\n"),
      cut(RELATIONS, "    deviceCodes: ", "\n"),
    ],
    mentions: "apps/cli|init-cli|pnpm cli|command \\(cli|device[- ](sign|auth|code)|auth/device",
    paths: ["apps/cli", "apps/web/src/app/(auth)/auth/device", "packages/contract/src/command"],
  },
  desktop: {
    edits: [
      cut(AGENTS, "- **Desktop** (Electron)", "\n"),
      cut(AGENTS, "  desktop/ ", "\n"),
      cut(AGENTS, "- `apps/desktop`:", "\n"),
      cut(AGENTS, "- **The desktop app releases", "\n"),
      cut(PRACTICES_DEVELOPMENT, "- Desktop is tested by flows", "\n"),
      cut(PRACTICES_TOOLING, "- Desktop releases run", "\n"),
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
    mentions: "desktop|\\belectron\\b",
    paths: [
      "apps/desktop",
      "apps/web/src/components/desktop-menu-listener.tsx",
      "apps/web/src/components/desktop-update-banner.tsx",
      "apps/web/src/lib/desktop-bridge.ts",
    ],
  },
  docs: {
    edits: [
      cut("apps/cli/README.md", " How it\nworks is", "→ Command."),
      drop("apps/desktop/AGENTS.md", " (`apps/web/content/docs/launch/deployment.mdx`)"),
      drop(PRACTICES_UI, " (`apps/web/content/docs/build/mutations.mdx` → Pending States)"),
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
      cut(AGENTS, "- **Extension** (WXT)", "\n"),
      cut(AGENTS, "  extension/ ", "\n"),
      cut(AGENTS, "- `apps/extension`:", "\n"),
      cut(PRACTICES_DEVELOPMENT, "- The extension is tested by flows", "\n"),
      drop(PRACTICES_TOOLING, ", `wxt prepare`"),
      drop(PRACTICES_UI, ", `apps/extension/src/entrypoints/options/settings-machine.ts`"),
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
      "apps/extension|dev:extension|chrome extension|browser extension|extension-popup|\\bwxt\\b",
    paths: ["apps/extension"],
  },
  init: {
    edits: [
      swap(CI, "branches: [main, single-tenant]", "branches: [main]"),
      cut(
        CI,
        "\n  # Makes a project the way `pnpm bootstrap` does",
        'echo multi || echo single)"\n',
      ),
      drop(
        ".github/workflows/actions.lock",
        `    '.github/workflows/single-tenant-sync.yml': []\n`,
      ),
      script("teardown"),
      cut(".claude/settings.json", `    "ask": ["Bash(pnpm teardown *)"]`, "\n"),
      cut(ENV_EXAMPLE, "# The store's id and, for cloud", `VERCEL_GIT_REPO_SLUG="init"\n`),
      swap(AGENTS, `${SAME_TEXT} A stricter rule\nelsewhere`, "A stricter rule elsewhere"),
      drop(AGENTS, `${SAME_TEXT}\n\n`),
      cut(AGENTS, "The same text in every kyh repo with more than one way in", "copy it out.\n\n"),
      cut(AGENTS, "## Starting a new project from init", "already set up.\n\n"),
      cut(AGENTS, " Run by a person at a terminal without `--yes`", "lists the flags."),
      cut(AGENTS, " The script skips ids\nthat name another repo", "or delete the lines."),
      swap(
        AGENTS,
        "pnpm bootstrap        # Make a new project",
        `${PROVISION}# Make a new project`,
      ),
      cut(AGENTS, "# Make a new project", "\n"),
      drop(PRACTICES_DEVELOPMENT, "the `bootstrap` skill, "),
      cut(PRACTICES_DEVELOPMENT, "- A new project starts from the `bootstrap` skill.", "\n"),
      drop(PRACTICES_DEVELOPMENT, ", the same in every kyh repo"),
      cut(`${DOCS}/installation.mdx`, "**Starting a project of your own?**", "\n\n"),
      cut(`${DOCS}/agent-driven-development.mdx`, "At a terminal, without `--yes`", "\n\n"),
      cut(`${DOCS}/introduction.mdx`, "- **Only What You Need**", "\n"),
      swap(MARKDOWN, ":** starting a new", `:** ${DESCRIPTION} starting a new`),
      cut(MARKDOWN, " starting a new TypeScript product", "verification is one command."),
      cut(MARKDOWN, "  `**How to use it:**", "\n"),
      cut(MARKDOWN, `  "**Not a fit:**`, "\n"),
      cut(LLMS_TEST, "    assert.match(prose, /\\*\\*Not a fit", "\n"),
      swap(MCP, "} is a TypeScript starter", `}: ${DESCRIPTION}\\n\\n is a TypeScript starter`),
      cut(MCP, " is a TypeScript starter", "typed stack. "),
      cut(MCP, " Start a project from the template", "in the copy."),
    ],
    mentions:
      "(^|[^@])kyh|kaiyu|discord\\.gg|OWNER/|\\w\\.example\\.com|starter kit|starter template|boilerplate|teardown|single-tenant",
    paths: [
      ".agents/skills/single-tenant-sync",
      ".claude/skills/single-tenant-sync",
      ".github/workflows/single-tenant-sync.yml",
      ".agents/skills/bootstrap/scripts/teardown.ts",
      ".agents/skills/bootstrap/scripts/teardown-plan.ts",
      ".agents/skills/bootstrap/scripts/teardown-plan.test.ts",
      "apps/web/vercel.json",
    ],
  },
  legal: {
    edits: [
      cut(AGENTS, "- **The legal pages describe", "\n"),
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
      cut(FOOTER, footerItem("privacy"), "</li>\n"),
      cut(FOOTER, footerItem("terms"), "</li>\n"),
      cut(OG_PAGES, "const LEGAL_PAGES", "\n\n"),
      swap(OG_PAGES, "(about, contact, privacy, terms)", "(about, contact)"),
      cut(OG_PAGES, "  const eyebrow =", "\n\n"),
      swap(OG_PAGES, "    eyebrow,\n", `    eyebrow: "Project",\n`),
      cut(OPENAPI, "        termsOfService:", "\n"),
      cut(OPENAPI_TEST, "    termsOfService: z", "\n"),
      cut(OPENAPI_TEST, `  test("links the terms of use"`, "\n  });\n\n"),
      swap(SITE_PAGES_TEST, "the four files", "the two files"),
      drop(SITE_PAGES_TEST, `      "privacy.mdx",\n      "terms.mdx",\n`),
    ],
    mentions: "\\blegal|privacy|terms of use|terms\\.mdx",
    paths: [
      "apps/web/src/app/(legal)",
      "apps/web/content/pages/privacy.mdx",
      "apps/web/content/pages/terms.mdx",
      "apps/web/src/lib/legal-pages.test.ts",
    ],
  },
  marketing: {
    edits: [
      swap("apps/web/next.config.ts", PREFETCHING, PREFETCHING + HOME_REDIRECT),
      swap(LEGAL_LAYOUT, SHARED_LAYOUT, PLAIN_LAYOUT),
      cut(FLOWS, `      await page.locator("a[href='/auth/login']")`, "\n"),
      flow("waitlist-join"),
      cut(SITEMAP, `    {\n      changeFrequency: "weekly",`, "    },\n"),
      cut(MARKDOWN, "export const renderHomeMarkdown", "\n  ]);\n\n"),
      swap(MARKDOWN_TEST, "renderHomeMarkdown, renderNotFound", "renderNotFound"),
      cut(MARKDOWN_TEST, "const pages = ", "}));\n\n"),
      cut(MARKDOWN_TEST, `describe("renderHomeMarkdown"`, "\n});\n\n"),
      swap(MARKDOWN_ROUTE, "renderHomeMarkdown, renderNotFound", "renderNotFound"),
      drop(MARKDOWN_ROUTE, "sitePageLinks, "),
      cut(MARKDOWN_ROUTE, "  if (slug.length === 0) {", "\n  }\n\n"),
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
      cut(OPENAPI, `        { description: "Pre-launch email signups`, "\n"),
      swap(OPENAPI_TEST, "every operation except waitlist.join", "every operation"),
      swap(OPENAPI_TEST, `["post /waitlist/join"]`, "[]"),
      cut(CONTRACT_TOOLS, "  waitlist_join: ", "\n"),
      swap(CONTRACT_TOOLS_TEST, `["waitlist_join"]`, "[]"),
      cut(MOBILE_PARITY_TEST, `    "waitlist.join"`, "\n"),
      cut(WEB_PARITY_TEST, `    "authClient.useSession"`, "\n"),
      cut(CONTRACT, "import { waitlistContract }", "\n"),
      cut(CONTRACT, "  waitlist: ", "\n"),
      cut("packages/contract/package.json", `,\n    "./waitlist/waitlist-schema"`, `.ts"`),
      cut(ROOT_ROUTER, "import { waitlistRouter }", "\n"),
      cut(ROOT_ROUTER, "  waitlist: ", "\n"),
      swap(SCHEMA, "import { organization, user }", "import { organization }"),
      cut(SCHEMA, "export const waitlist", "\n);\n\n"),
      cut(RELATIONS, "  waitlist: {", "\n  },\n"),
    ],
    mentions: "marketing|waitlist|landing page|about\\.mdx",
    paths: [
      "apps/web/src/app/(marketing)",
      "apps/web/content/pages/about.mdx",
      "apps/web/content/pages/contact.mdx",
      "apps/web/src/lib/site-pages.test.ts",
      "packages/contract/src/waitlist",
      "packages/service/src/waitlist",
    ],
  },
  mobile: {
    edits: [
      cut(AGENTS, "- **Mobile** (Expo)", "\n"),
      cut(AGENTS, "  mobile/ ", "\n"),
      cut(AGENTS, "- `apps/mobile`:", "\n"),
      cut(AGENTS, "- **The mobile app releases", "\n"),
      cut(AGENTS, " everywhere but `apps/mobile`, whose", "extensionless imports"),
      cut(PRACTICES_BETTER_AUTH, "- The mobile oRPC link", "\n"),
      cut(PRACTICES_BETTER_AUTH, "- React Native has no `window` events", "\n"),
      cut(PRACTICES_DEVELOPMENT, "- Mobile is tested by flows", "\n"),
      cut(PRACTICES_TOOLING, " `apps/mobile` has its own version", "SDK pins."),
      cut(PRACTICES_TOOLING, "- EAS takes an exact Node version", "\n"),
      cut(PRACTICES_TOOLING, " but `apps/mobile`, where Metro", "extensionless specifiers"),
      cut(PRACTICES_TOOLING, " In `apps/mobile`, `no-template-classname`", "no `cn`."),
      cut(PRACTICES_TOOLING, "- Mobile releases run", "\n"),
      cut(PRACTICES_UI, "- The mobile app repeats the web's dark tokens", "\n"),
      drop(RUN, "\nA mobile flow needs a device adb reaches."),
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
    mentions: "(?<!apple-)mobile|\\bexpo\\b|android|nativewind|react native|\\beas\\b",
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
  readonly paths?: readonly string[];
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
  {
    edits: [drop(RUN, "\nA flow on another surface than the web builds its app first.")],
    of: ["desktop", "extension", "mobile"],
  },
  {
    edits: [
      cut(PRACTICES_NEXTJS, "- Prose pages are MDX", "\n"),
      swap(SOURCE, "defineCollections, defineDocs", "defineDocs"),
      cut(SOURCE, "\nimport { renderSitePageMarkdown }", "\n"),
      cut(SOURCE, "const pages = defineCollections", "});\n\n"),
      cut(SOURCE, "\nconst sitePageSource", "  });\n"),
      swap(SITEMAP, "sitePageLinks, source", "source"),
      cut(SITEMAP, "  const lastModified", "\n\n"),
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
      cut(MARKDOWN, "/** A site page as Markdown", "]);\n\n"),
      drop(MARKDOWN_TEST, ", renderSitePageMarkdown"),
      cut(MARKDOWN_TEST, `\ndescribe("renderSitePageMarkdown"`, "\n});\n"),
      swap(MARKDOWN_ROUTE, "findSitePage, getLLMText, getSitePageText", "getLLMText"),
      swap(
        MARKDOWN_ROUTE,
        `if (slug[0] === "docs") {\n    const page = source.getPage(slug.slice(1));`,
        `const page = slug[0] === "docs" ? source.getPage(slug.slice(1)) : undefined;`,
      ),
      cut(MARKDOWN_ROUTE, "\n  }\n\n  const sitePage", ": undefined;"),
    ],
    of: ["legal", "marketing"],
    paths: ["apps/web/src/components/site-page-view.tsx", "apps/web/src/app/og/pages"],
  },
];
