import { createOwner } from "./organization.test-utils.ts";

/** A new signed-in caller called `name`, and what they own rows as: the input that names it, and its id. */
export const createScope = async (name: string) => {
  const { context, organization } = await createOwner(name);

  return { context, ownerId: organization.id, scope: { slug: organization.slug } };
};
