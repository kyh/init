import { authFailureOf } from "./auth-failure.ts";

/** Digits in an emailed sign-in code: better-auth's `emailOTP` default. */
export const SIGN_IN_CODE_LENGTH = 6;

const CODE_ERRORS = new Map([
  ["INVALID_OTP", "That code isn't right. Check it and try again."],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many tries. Send a new code."],
]);

/** What to tell someone whose sign-in failed: our words for a bad code, else the server's. */
export const signInErrorOf = (thrown: Error) => {
  const failure = authFailureOf(thrown);

  return CODE_ERRORS.get(failure.code ?? "") ?? failure.message;
};

/** The name a new account starts with: the part of its email before the `@`. */
export const nameFromEmail = (email: string) => {
  const [prefix = ""] = email.split("@");

  return prefix === "" ? "User" : prefix;
};
