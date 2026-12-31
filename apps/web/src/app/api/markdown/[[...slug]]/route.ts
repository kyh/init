import { renderHomeMarkdown, renderNotFoundMarkdown } from "#/lib/agent/markdown.ts";
import { findSitePage, getLLMText, getSitePageText, sitePageLinks, source } from "#/lib/source.ts";

const estimateTokens = (text: string) => Math.ceil(text.length / 4);

const markdownResponse = (text: string, status = 200) =>
  new Response(text, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "X-Robots-Tag": "noindex",
      "x-markdown-tokens": String(estimateTokens(text)),
    },
    status,
  });

const renderPage = async (slug: string[]) => {
  // if: marketing
  if (slug.length === 0) {
    return renderHomeMarkdown(sitePageLinks());
  }
  // end: marketing

  // if: docs
  if (slug[0] === "docs") {
    const page = source.getPage(slug.slice(1));

    return page ? await getLLMText(page) : null;
  }
  // end: docs

  // if: legal or marketing
  const sitePage = findSitePage(`/${slug.join("/")}`);

  return sitePage ? await getSitePageText(sitePage) : null;
  // else: return null;
  // end: legal or marketing
};

/**
 * Serves markdown representations of HTML pages. Reached via a proxy rewrite
 * (src/proxy.ts) when the request prefers `text/markdown`. Unknown paths get a
 * Markdown 404 pointing at the discovery surfaces.
 */
export const GET = async (
  _request: Request,
  { params }: RouteContext<"/api/markdown/[[...slug]]">,
) => {
  const { slug = [] } = await params;
  const markdown = await renderPage(slug);

  return markdown === null
    ? markdownResponse(renderNotFoundMarkdown(`/${slug.join("/")}`), 404)
    : markdownResponse(markdown);
};
