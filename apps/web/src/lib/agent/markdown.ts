import { siteConfig } from "#/lib/site-config.ts";

/** A page as an index lists it; `url` is site-relative. */
export interface PageLink {
  title: string;
  description: string;
  url: string;
}

export const absoluteUrl = (path: string) => `${siteConfig.url}${path}`;

/** The machine-readable surfaces an agent can use to find its way around. */
export const agentLinks = [
  { description: "documentation", title: "Docs", url: absoluteUrl("/docs") },
  { description: "doc index for agents", title: "llms.txt", url: absoluteUrl("/llms.txt") },
  { description: "every public URL", title: "Sitemap", url: absoluteUrl("/sitemap.xml") },
  { description: "REST API description", title: "OpenAPI", url: absoluteUrl("/openapi.json") },
  {
    description: "MCP server: the docs and every API operation as tools",
    title: "MCP",
    url: absoluteUrl("/mcp"),
  },
  {
    description: "RFC 9727 API catalog",
    title: "API catalog",
    url: absoluteUrl("/.well-known/api-catalog"),
  },
];

export const whenToUse = [
  `**When to use ${siteConfig.name}:** starting a new TypeScript product that needs a web app plus any of mobile (Expo), browser extension (WXT), or desktop (Electron) from one codebase, with auth, multi-tenant organizations, Stripe billing, and a typed API already wired. It suits teams that let coding agents do most of the edits: setup is headless and verification is one command.`,
  `**How to use it:** \`gh repo create my-app --template kyh/init --private --clone\`, then follow \`.agents/skills/bootstrap/SKILL.md\` in the copy: it asks which apps to keep, whether the product needs billing, a marketing site, an MCP server, a docs site and legal pages, and whether it is multi-tenant, removes the rest, and proves what is left runs. To run ${siteConfig.name} as it is: \`pnpm install && pnpm bootstrap --yes\`, then \`pnpm dev:web\`. There is no create CLI or hosted service; you fork the template and own the code.`,
  "**Not a fit:** adding features to an existing app, non-TypeScript backends, or projects that want a hosted backend-as-a-service instead of their own Postgres.",
];

const linkList = (links: PageLink[]) =>
  links.map((link) => `- [${link.title}](${link.url}): ${link.description}`);

const document = (lines: string[]) => `${lines.join("\n")}\n`;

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

/** A site page as Markdown: its title, its description as the lead, then the page's own Markdown. */
export const renderSitePageMarkdown = (page: {
  title: string;
  description: string;
  body: string;
}) => document([`# ${page.title}`, "", `> ${page.description}`, "", page.body.trim()]);

export const renderNotFoundMarkdown = (pathname: string) =>
  document([
    "# 404: page not found",
    "",
    `Nothing exists at \`${pathname}\` on ${siteConfig.name}. Try one of these instead:`,
    "",
    `- [Home](${absoluteUrl("/")}): what ${siteConfig.name} is`,
    ...linkList(agentLinks),
  ]);
