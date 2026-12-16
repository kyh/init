import { COMMAND_CLIENT_ID } from "@repo/contract/command/command-sign-in";

import product from "../package.json" with { type: "json" };

export const VERSION = product.version;

/** What the command is typed as. A fork renames it here, in `bin` and in `vite.config.ts`. */
export const COMMAND = "init-cli";

/** The site a sign-in goes to unless `--site` or `INIT_SITE` names another. */
export const DEFAULT_SITE = "http://localhost:3000";

const SYSTEMS: Readonly<Partial<Record<NodeJS.Platform, string>>> = {
  darwin: "Macintosh",
  linux: "Linux",
  win32: "Windows",
};

export const userAgentOf = (platform: NodeJS.Platform) =>
  `${COMMAND_CLIENT_ID}/${VERSION} (${SYSTEMS[platform] ?? platform})`;
