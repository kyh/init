import { spawnSync } from "node:child_process";
import path from "node:path";

import { consola } from "consola";

import { output, ROOT } from "./shell.ts";

interface CodingAgent {
  readonly command: string;
  readonly install: string;
  readonly name: string;
}

const AGENTS: readonly CodingAgent[] = [
  { command: "claude", install: "https://code.claude.com/docs/en/setup", name: "Claude Code" },
  { command: "codex", install: "https://learn.chatgpt.com/docs/codex/cli", name: "Codex" },
];

/** What an agent reads to finish a project. */
export const SKILL = path.join(ROOT, ".agents/skills/bootstrap/SKILL.md");

const isInstalled = ({ command }: CodingAgent) => output(command, ["--version"]) !== undefined;

/** Opens the user's coding agent in the new project on the skill's next step, until they leave it. */
export const openAgent = (project: string) => {
  const agent = AGENTS.find(isInstalled);
  const prompt = `init's script just made this project. Read ${SKILL} and carry on from "Make it theirs".`;

  if (agent === undefined) {
    const installs = AGENTS.map(({ install, name }) => `  - install ${name} (${install})`);

    consola.warn(
      [
        "Found neither Claude Code nor Codex to do the rest. Either:",
        ...installs,
        `  - or open another coding agent in ${project} and tell it: ${prompt}`,
      ].join("\n"),
    );

    return 1;
  }

  consola.start(`Opening ${agent.name}`);

  return spawnSync(agent.command, [prompt], { cwd: project, stdio: "inherit" }).status ?? 1;
};
