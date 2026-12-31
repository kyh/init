import { siteConfig } from "#/lib/site-config.ts";

/** What a client reads before it calls any tool. */
export const mcpInstructions = [
  // if: init
  `${siteConfig.name} is a TypeScript starter for web, mobile, extension and desktop apps on one typed stack.`,
  // else: `${siteConfig.name}: ${siteConfig.description}`,
  // end: init
  // if: docs
  "Use docs_search to find the page that covers a task, then docs_get for that page as Markdown.",
  "Every other tool runs a procedure of the app's own API.",
  // else: "Every tool runs a procedure of the app's own API.",
  // end: docs
  "The first one that acts for a person has the client ask them to sign in, and the rest of the session is theirs:",
  "call organization_list for the slug most tools take, and", // if: organizations
  "ask before anything that deletes, removes or emails someone.",
  // if: init
  "To start a project from it, clone https://github.com/kyh/init and follow `.agents/skills/bootstrap/SKILL.md` there.",
  // end: init
].join(" ");
