/** The device-authorization client the command signs in as, and its name in a session's user agent. */
export const COMMAND_CLIENT_ID = "init-command";

/** The page that approves a command's sign-in code. */
export const COMMAND_DEVICE_PATH = "/auth/device";

/** A code as the server compares it: letters and digits, upper case. */
export const typedCode = (typed: string) => typed.toUpperCase().replaceAll(/[^A-Z0-9]/gu, "");

/** A code as a person reads it: `ABCD-EFGH`. */
export const shownCode = (code: string) => {
  const typed = typedCode(code);

  return typed.length === 8 ? `${typed.slice(0, 4)}-${typed.slice(4)}` : typed;
};
