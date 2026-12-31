/** Whether Claude Code or Codex ran this command itself, rather than a person in a terminal. */
export const startedByAgent = () =>
  [process.env.CLAUDE_CODE_CHILD_SESSION, process.env.CODEX_THREAD_ID].some(
    (id) => id !== undefined && id.trim() !== "",
  );

/** The folder that pnpm was run in, which is not init's when `@kyh/init` runs it. */
export const calledFrom = () => process.env.INIT_CWD ?? process.cwd();
