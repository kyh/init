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

const moreGuidance = (matched: number, limit: number) =>
  limit < MCP_SEARCH_LIMIT && matched <= MCP_SEARCH_LIMIT
    ? `${matched - limit} more pages matched. Call again with limit ${matched} to see them, or narrow the query.`
    : "More pages matched than one call returns. Narrow the query to find the page you need.";

/**
 * `docs_search`'s guidance, from how many pages matched (counted up to one past
 * `MCP_SEARCH_LIMIT`) and the `limit` asked for: what to try when none did or more did than were
 * returned, and nothing otherwise.
 */
export const searchGuidance = (matched: number, limit: number) => {
  if (matched === 0) {
    return "No page matched. Try other words, or call docs_search with no query to list every page.";
  }

  return matched > limit ? moreGuidance(matched, limit) : undefined;
};

export const mcpInstructions = `${siteConfig.name} is a TypeScript starter for web, mobile, extension and desktop apps on one typed stack. Use docs_search to find the page that covers a task (setup, auth, the API, the database, deploys), then docs_get for that page as Markdown. Every other tool runs a procedure of the app's own API. The first one that acts for a person has the client ask them to sign in, and the rest of the session is theirs: call organization_list for the slug most tools take, and ask before anything that deletes, removes or emails someone. Start a project from the template with \`gh repo create my-app --template kyh/init --private --clone\`, then follow \`.agents/skills/bootstrap/SKILL.md\` in the copy.`;
