import { defineRelations } from "drizzle-orm";

import * as schema from "./drizzle-schema.ts";
import * as schemaAuth from "./drizzle-schema-auth.ts";

// WARNING: better-auth's adapter finds tables through this graph, so every table must be in it even with no relation.
export const relations = defineRelations({ ...schemaAuth, ...schema }, (r) => ({
  account: {
    user: r.one.user({ from: r.account.userId, to: r.user.id }),
  },
  deviceCode: {
    user: r.one.user({ from: r.deviceCode.userId, to: r.user.id }),
  },
  session: {
    user: r.one.user({ from: r.session.userId, to: r.user.id }),
  },
  todo: {
    user: r.one.user({ from: r.todo.userId, to: r.user.id }),
  },
  user: {
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    deviceCodes: r.many.deviceCode({ from: r.user.id, to: r.deviceCode.userId }),
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    todos: r.many.todo({ from: r.user.id, to: r.todo.userId }),
  },
  waitlist: {
    user: r.one.user({ from: r.waitlist.userId, to: r.user.id }),
  },
}));
