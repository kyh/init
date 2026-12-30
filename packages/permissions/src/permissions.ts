import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";
import { z } from "zod";

const statement = {
  ...defaultStatements,
  billing: ["manage"], // if: billing
} as const;

export const ac = createAccessControl(statement);

const owner = ac.newRole({
  ...ownerAc.statements,
  billing: ["manage"], // if: billing
});

const admin = ac.newRole({
  ...adminAc.statements,
  billing: ["manage"], // if: billing
});

const member = ac.newRole({
  ...memberAc.statements,
  billing: [], // if: billing
});

export const roles = { admin, member, owner };

export const roleSchema = z.enum(["owner", "admin", "member"], {
  error: "Select a role",
});

export type Role = z.infer<typeof roleSchema>;

export const ROLES: readonly Role[] = roleSchema.options;

/** Unknown roles fail closed. */
export const hasPermission = (
  role: string | null | undefined,
  permissions: Parameters<(typeof roles)["owner"]["authorize"]>[0],
) => {
  const parsed = roleSchema.safeParse(role);

  return parsed.success && roles[parsed.data].authorize(permissions).success;
};
