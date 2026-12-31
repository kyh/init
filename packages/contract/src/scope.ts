import { protectedBase } from "./base.ts";

/** Implementations must `.use(requireScope)`, so every input extends `scopeInput`. */
export const scopedBase = protectedBase.errors({
  FORBIDDEN: {
    message: "Not a member of the organization, or a member whose role doesn't allow it",
  },
  NOT_FOUND: { message: "The organization or a record in it does not exist" },
});

/** How a call names whose rows it works on. */
export { organizationInput as scopeInput } from "./organization/organization-schema.ts";
