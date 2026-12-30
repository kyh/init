import { spawnSync } from "node:child_process";
import path from "node:path";

import { ROOT } from "./shell.ts";

interface CodingAgent {
  readonly command: string;
  readonly install: string;
  readonly name: string;
}

const AGENTS: readonly CodingAgent[] = [
  { command: "claude", install: "https://code.claude.com/docs/en/setup", name: "Claude Code" },
  { command: "codex", install: "https://learn.chatgpt.com/docs/codex/cli", name: "Codex" },
];

const SKILL = path.join(ROOT, ".agents/skills/bootstrap/SKILL.md");

const isInstalled = ({ command }: CodingAgent) =>
  spawnSync(command, ["--version"], { stdio: "ignore" }).status === 0;

/** Opens the user's coding agent in the new project on the skill's next step, until they leave it. */
export const openAgent = (project: string) => {
  const agent = AGENTS.find(isInstalled);
  const prompt = `init's script just made this project. Read ${SKILL} and carry on from "Make it theirs".`;

  if (agent === undefined) {
    const installs = AGENTS.map(({ install, name }) => `  - install ${name} (${install})`);

    console.log(
      [
        "\nFound neither Claude Code nor Codex to do the rest. Either:",
        ...installs,
        `  - or open another coding agent in ${project} and tell it: ${prompt}\n`,
      ].join("\n"),
    );

    return 1;
  }

  console.log(`\nOpening ${agent.name}...\n`);

  return spawnSync(agent.command, [prompt], { cwd: project, stdio: "inherit" }).status ?? 1;
};
