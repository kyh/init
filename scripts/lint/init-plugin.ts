import { definePlugin, defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

const rootName = (callee: ESTree.Expression | ESTree.Super) => {
  let node = callee;

  while (node.type === "MemberExpression") {
    node = node.object;
  }

  return node.type === "Identifier" ? node.name : undefined;
};

const hasFetchOptions = (argument: ESTree.Argument) =>
  argument.type === "ObjectExpression" &&
  argument.properties.some(
    (property) =>
      property.type === "Property" &&
      property.key.type === "Identifier" &&
      property.key.name === "fetchOptions",
  );

const noAuthFetchOptions = defineRule({
  create(context) {
    return {
      CallExpression(node) {
        if (rootName(node.callee) === "authClient" && node.arguments.some(hasFetchOptions)) {
          context.report({ messageId: "perCall", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "Call authClient one way: it throws by itself, inside a mutation." },
    messages: {
      perCall:
        "authClient already throws on every failure (lib/auth-client.ts). Drop fetchOptions, call it in a TanStack useMutation, and read the failure with authFailureOf.",
    },
    type: "problem",
  },
});

const propertyOf = (object: ESTree.ObjectExpression, name: string) =>
  object.properties.find(
    (property) =>
      property.type === "Property" &&
      property.key.type === "Identifier" &&
      property.key.name === name,
  );

const namesOrganization = (argument: ESTree.Argument | undefined) => {
  if (argument?.type !== "ObjectExpression") {
    return false;
  }

  const nested = ["data", "query"].map((name) => propertyOf(argument, name));

  const objects = nested.flatMap((property) =>
    property?.type === "Property" && property.value.type === "ObjectExpression"
      ? [property.value]
      : [],
  );

  return [argument, ...objects].some((object) => propertyOf(object, "organizationId"));
};

const organizationMethod = (callee: ESTree.Expression | ESTree.Super) =>
  callee.type === "MemberExpression" &&
  callee.property.type === "Identifier" &&
  callee.object.type === "MemberExpression" &&
  callee.object.property.type === "Identifier" &&
  callee.object.property.name === "organization" &&
  rootName(callee) === "authClient"
    ? callee.property.name
    : undefined;

const TAKE_NO_ORGANIZATION: ReadonlySet<string> = new Set([
  "acceptInvitation",
  "cancelInvitation",
  "checkSlug",
  "create",
  "getInvitation",
  "list",
  "listUserInvitations",
  "rejectInvitation",
]);

const nameOrganization = defineRule({
  create(context) {
    return {
      CallExpression(node) {
        const method = organizationMethod(node.callee);

        if (
          method !== undefined &&
          !TAKE_NO_ORGANIZATION.has(method) &&
          !namesOrganization(node.arguments[0])
        ) {
          context.report({ data: { method }, messageId: "unnamed", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "Every authClient.organization call names its organization." },
    messages: {
      unnamed:
        "Pass organizationId in the object literal given to authClient.organization.{{method}}. Without it better-auth uses the session's active organization, which another tab can change, not the one on screen.",
    },
    type: "problem",
  },
});

const noServerActions = defineRule({
  create(context) {
    return {
      ExpressionStatement(node) {
        if (node.directive === "use server") {
          context.report({ messageId: "serverAction", node });
        }
      },
    };
  },
  meta: {
    docs: {
      description: "Mutations go through oRPC or the better-auth client, never Server Actions.",
    },
    messages: {
      serverAction:
        "No Server Actions: every platform shares one typed surface. Add an oRPC procedure (@repo/contract + @repo/service) or call the better-auth client.",
    },
    type: "problem",
  },
});

const rlsTables = defineRule({
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "pgTable") {
          context.report({ messageId: "bare", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "Every table turns on Row Level Security." },
    messages: {
      bare: "Declare the table with pgTable.withRLS(...): a bare pgTable(...) leaves Row Level Security off, so Supabase's public API can read it.",
    },
    type: "problem",
  },
});

/** Repo-specific rules, each one a convention a review comment once had to repeat. */
const plugin = definePlugin({
  meta: { name: "init" },
  rules: {
    "name-organization": nameOrganization,
    "no-auth-fetch-options": noAuthFetchOptions,
    "no-server-actions": noServerActions,
    "rls-tables": rlsTables,
  },
});

export default plugin;
