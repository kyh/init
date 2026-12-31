import type { AgentCommand } from "./prompt.ts";

const isSet = (id: string | undefined) => id !== undefined && id.trim() !== "";

/** The coding agent that ran this command itself, or undefined when a person or a machine did. */
export const callingAgent = () => {
  if (isSet(process.env.CLAUDE_CODE_CHILD_SESSION)) {
    return "claude" satisfies AgentCommand;
  }

  return isSet(process.env.CODEX_THREAD_ID) ? ("codex" satisfies AgentCommand) : undefined;
};

/** The folder that pnpm was run in, which is not init's when `@kyh/init` runs it. */
export const calledFrom = () => process.env.INIT_CWD ?? process.cwd();
