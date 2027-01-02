import { spawnSync } from "node:child_process";

import { consola } from "consola";

import type { AgentCommand } from "./prompt.ts";
import { output } from "./shell.ts";

interface CodingAgent {
  readonly command: AgentCommand;
  readonly install: string;
  readonly name: string;
}

const AGENTS: readonly CodingAgent[] = [
  { command: "claude", install: "https://code.claude.com/docs/en/setup", name: "Claude Code" },
  { command: "codex", install: "https://learn.chatgpt.com/docs/codex/cli", name: "Codex" },
];

const isInstalled = ({ command }: CodingAgent) => output(command, ["--version"]) !== undefined;

/**
 * Opens the user's coding agent in `project` with the prompt written for it, until they leave it.
 * Returns the status it ended with, or `withoutOne` when there is none to open.
 */
export const openAgent = (
  project: string,
  promptOf: (agent: AgentCommand) => string,
  withoutOne: number,
) => {
  const agent = AGENTS.find(isInstalled);

  if (agent === undefined) {
    const installs = AGENTS.map(({ install, name }) => `  - install ${name} (${install})`);

    consola.warn(
      [
        "Found neither Claude Code nor Codex to do the rest. Either:",
        ...installs,
        `  - or open another coding agent in ${project} and tell it to run: pnpm dlx @kyh/init next --project .`,
      ].join("\n"),
    );

    return withoutOne;
  }

  consola.start(`Opening ${agent.name}`);

  return (
    spawnSync(agent.command, [promptOf(agent.command)], { cwd: project, stdio: "inherit" })
      .status ?? 1
  );
};
