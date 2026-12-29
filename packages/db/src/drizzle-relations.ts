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
  invitation: {
    organization: r.one.organization({ from: r.invitation.organizationId, to: r.organization.id }),
    user: r.one.user({ from: r.invitation.inviterId, to: r.user.id }),
  },
  member: {
    organization: r.one.organization({ from: r.member.organizationId, to: r.organization.id }),
    user: r.one.user({ from: r.member.userId, to: r.user.id }),
  },
  organization: {
    invitations: r.many.invitation({ from: r.organization.id, to: r.invitation.organizationId }),
    members: r.many.member({ from: r.organization.id, to: r.member.organizationId }),
  },
  oauthConsent: {
    client: r.one.oauthClient({ from: r.oauthConsent.clientId, to: r.oauthClient.clientId }),
    user: r.one.user({ from: r.oauthConsent.userId, to: r.user.id }),
  },
  session: {
    user: r.one.user({ from: r.session.userId, to: r.user.id }),
  },
  todo: {
    organization: r.one.organization({ from: r.todo.organizationId, to: r.organization.id }),
  },
  user: {
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    deviceCodes: r.many.deviceCode({ from: r.user.id, to: r.deviceCode.userId }),
    invitations: r.many.invitation({ from: r.user.id, to: r.invitation.inviterId }),
    members: r.many.member({ from: r.user.id, to: r.member.userId }),
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
  },
  waitlist: {
    user: r.one.user({ from: r.waitlist.userId, to: r.user.id }),
  },
}));
