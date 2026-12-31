import { siteConfig } from "#/lib/site-config.ts";

import { absoluteUrl, agentLinks, whenToUse } from "./markdown.ts";
import type { PageLink } from "./markdown.ts";

/**
 * `/llms.txt` in the llmstxt.org shape: H1, blockquote summary, free prose, then
 * H2 sections that hold only link lists. The when-to-use guidance sits in the
 * prose block because the spec reserves H2 sections for links.
 */
export const renderLlmsTxt = (
  docs: { title: string; url: string }[], // if: docs
  pages: PageLink[], // if: legal or marketing
) =>
  [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    ...whenToUse.flatMap((paragraph) => [paragraph, ""]),
    "Every page listed here also answers `Accept: text/markdown` with a Markdown version.",
    "",
    // if: docs
    "## Docs",
    "",
    ...docs.map((doc) => `- [${doc.title}](${absoluteUrl(doc.url)})`),
    "",
    // end: docs
    "## Agent resources",
    "",
    ...agentLinks.map((link) => `- [${link.title}](${link.url}): ${link.description}`),
    "",
    // if: legal or marketing
    "## Optional",
    "",
    `- [Source code](${siteConfig.repository}): GitHub repository, MIT licensed`, // if: init
    ...pages.map((page) => `- [${page.title}](${absoluteUrl(page.url)}): ${page.description}`),
    "",
    // end: legal or marketing
  ].join("\n");
