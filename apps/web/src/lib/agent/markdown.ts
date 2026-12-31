import { siteConfig } from "#/lib/site-config.ts";

// if: legal or marketing
/** A page as an index lists it; `url` is site-relative. */
export interface PageLink {
  // else: interface PageLink {
  // end: legal or marketing
  title: string;
  description: string;
  url: string;
}

export const absoluteUrl = (path: string) => `${siteConfig.url}${path}`;

/** The machine-readable surfaces an agent can use to find its way around. */
export const agentLinks = [
  { description: "documentation", title: "Docs", url: absoluteUrl("/docs") }, // if: docs
  { description: "doc index for agents", title: "llms.txt", url: absoluteUrl("/llms.txt") },
  { description: "every public URL", title: "Sitemap", url: absoluteUrl("/sitemap.xml") },
  { description: "REST API description", title: "OpenAPI", url: absoluteUrl("/openapi.json") },
  // if: mcp
  {
    // if: docs
    description: "MCP server: the docs and every API operation as tools",
    // else: description: "MCP server: every API operation as tools",
    // end: docs
    title: "MCP",
    url: absoluteUrl("/mcp"),
  },
  // end: mcp
  {
    description: "RFC 9727 API catalog",
    title: "API catalog",
    url: absoluteUrl("/.well-known/api-catalog"),
  },
];

export const whenToUse = [
  // if: init
  `**When to use ${siteConfig.name}:** starting a new TypeScript product that needs a web app plus any of mobile (Expo), browser extension (WXT), or desktop (Electron) from one codebase, with auth, multi-tenant organizations, Stripe billing, and a typed API already wired. It suits teams that let coding agents do most of the edits: setup is headless and verification is one command.`,
  `**How to use it:** run \`pnpm dlx @kyh/init --help\`, which says what to ask the user. \`pnpm dlx @kyh/init my-app\` then writes a project of your own, with only the features you name in \`--with\`, checks it, pushes it to a new private GitHub repository unless you add \`--github none\`, and prints what is left to do. To run ${siteConfig.name} as it is, clone https://github.com/kyh/init, then \`pnpm install && pnpm bootstrap --yes\`, then \`pnpm dev:web\`. There is no hosted service; you own the code.`,
  "**Not a fit:** adding features to an existing app, non-TypeScript backends, or projects that want a hosted backend-as-a-service instead of their own Postgres.",
  // else: `**When to use ${siteConfig.name}:** ${siteConfig.description}`,
  // end: init
];

const linkList = (links: PageLink[]) =>
  links.map((link) => `- [${link.title}](${link.url}): ${link.description}`);

const document = (lines: string[]) => `${lines.join("\n")}\n`;

// if: marketing
export const renderHomeMarkdown = (pages: PageLink[]) =>
  document([
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    ...whenToUse.flatMap((paragraph) => [paragraph, ""]),
    "## Links",
    "",
    ...linkList(agentLinks),
    `- [Source](${siteConfig.repository}): GitHub repository`,
    ...linkList(pages.map((page) => ({ ...page, url: absoluteUrl(page.url) }))),
  ]);
// end: marketing

// if: legal or marketing
/** A site page as Markdown: its title, its description as the lead, then the page's own Markdown. */
export const renderSitePageMarkdown = (page: {
  title: string;
  description: string;
  body: string;
}) => document([`# ${page.title}`, "", `> ${page.description}`, "", page.body.trim()]);
// end: legal or marketing

export const renderNotFoundMarkdown = (pathname: string) =>
  document([
    "# 404: page not found",
    "",
    `Nothing exists at \`${pathname}\` on ${siteConfig.name}. Try one of these instead:`,
    "",
    `- [Home](${absoluteUrl("/")}): what ${siteConfig.name} is`,
    ...linkList(agentLinks),
  ]);
