import { getAuth } from "../auth/auth.ts";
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
  update: authed.update.handler(async ({ context, input }) => {
    const { internalAdapter } = await getAuth().$context;

    const { email, id, image, name } = await internalAdapter.updateUser(context.session.user.id, {
      name: input.name,
    });

    return { user: { email, id, image: image ?? null, name } };
  }),
};
