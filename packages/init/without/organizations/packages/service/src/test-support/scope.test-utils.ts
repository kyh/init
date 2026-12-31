import { createSignedInContext } from "./session.test-utils.ts";

/** A new signed-in caller called `name`, and what they own rows as: the input that names it, and its id. */
export const createScope = async (name: string) => {
  const context = await createSignedInContext(`owner@${name}.example`);

  return { context, ownerId: context.session.user.id, scope: {} };
};
