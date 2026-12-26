import { spawnSync } from "node:child_process";

import { ROOT } from "./shell.ts";

const IS_WINDOWS = process.platform === "win32";

interface CodingAgent {
  readonly command: string;
  readonly install: string;
  readonly name: string;
  readonly prompt: string;
}

const AGENTS: readonly CodingAgent[] = [
  {
    command: "claude",
    install: "https://code.claude.com/docs/en/setup",
    name: "Claude Code",
    prompt: "/bootstrap",
  },
  {
    command: "codex",
    install: "https://learn.chatgpt.com/docs/codex/cli",
    name: "Codex",
    prompt: "$bootstrap",
  },
];

const isInstalled = ({ command }: CodingAgent) =>
  spawnSync(command, ["--version"], { shell: IS_WINDOWS, stdio: "ignore" }).status === 0;

/** Opens the user's coding agent on the bootstrap skill, and waits until they leave it. */
export const openAgent = () => {
  const agent = AGENTS.find(isInstalled);

  if (agent === undefined) {
    const installs = AGENTS.map(({ install, name }) => `  - install ${name} (${install})`);

    console.log(
      [
        "\nFound neither Claude Code nor Codex to do the rest. Either:",
        ...installs,
        "  - or tell another coding agent: Follow .agents/skills/bootstrap/SKILL.md\n",
      ].join("\n"),
    );

    return 1;
  }

  console.log(`\nOpening ${agent.name}...\n`);

  const { status } = spawnSync(agent.command, [agent.prompt], {
    cwd: ROOT,
    shell: IS_WINDOWS,
    stdio: "inherit",
  });

  return status ?? 1;
};
