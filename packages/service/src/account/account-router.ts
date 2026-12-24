import { os, requireSession } from "../orpc.ts";

const authed = os.account.use(requireSession);

export const accountRouter = {
  get: authed.get.handler(({ context }) => {
    const { session, user } = context.session;

    return {
      activeOrganizationId: session.activeOrganizationId ?? null,
      user: { email: user.email, id: user.id, image: user.image ?? null, name: user.name },
    };
  }),
};
