import { os, requireSession } from "../orpc.ts";

const authed = os.account.use(requireSession);

export const accountRouter = {
  get: authed.get.handler(({ context }) => {
    const { user } = context.session;

    return {
      user: { email: user.email, id: user.id, image: user.image ?? null, name: user.name },
    };
  }),
};
