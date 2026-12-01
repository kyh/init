import { siteConfig } from "#/lib/site-config.ts";

/** A docs page as `/mcp` lists it: `path` is what `docs_get` takes. */
export interface DocEntry {
  description: string;
  path: string;
  title: string;
}

export const MCP_SEARCH_LIMIT = 50;

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const scoreOf = (doc: DocEntry, words: readonly string[]) => {
  const tokens = new Set(wordsOf(`${doc.title} ${doc.description} ${doc.path}`));

  return words.filter((word) => tokens.has(word)).length;
};

/**
 * The docs that match `query`, best first: a page scores one point for each of the query's words
 * its title, description or path holds as a whole word, and one holding none is left out. No query lists every
 * page by path.
 */
export const searchDocs = (docs: readonly DocEntry[], query: string | undefined, limit: number) => {
  const words = wordsOf(query ?? "");

  if (words.length === 0) {
    return docs.toSorted((a, b) => a.path.localeCompare(b.path)).slice(0, limit);
  }

  return docs
    .flatMap((doc) => {
      const score = scoreOf(doc, words);

      return score > 0 ? [{ doc, score }] : [];
    })
    .toSorted((a, b) => b.score - a.score || a.doc.path.localeCompare(b.doc.path))
    .slice(0, limit)
    .map(({ doc }) => doc);
};

export const mcpInstructions = `${siteConfig.name} is a TypeScript starter for web, mobile, extension and desktop apps on one typed stack. Use docs_search to find the page that covers a task (setup, auth, the API, the database, deploys), then docs_get for that page as Markdown. Start a project from the template with \`gh repo create my-app --template kyh/init --clone\`, then \`pnpm install && pnpm bootstrap --yes\`.`;
