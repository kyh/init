import type { User } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { expo } from "@better-auth/expo";
import { stripe } from "@better-auth/stripe";
import { COMMAND_CLIENT_ID, COMMAND_DEVICE_PATH } from "@repo/contract/command/command-sign-in";
import { ac, roles, hasPermission } from "@repo/permissions";
import { FALLBACK_ORGANIZATION_SLUG, slugify } from "@repo/permissions/slug";
import { db } from "@repo/db/drizzle-client";
import { session as sessionSchema, user as userSchema } from "@repo/db/drizzle-schema-auth";
import { betterAuth, logger } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware, formCsrfMiddleware } from "better-auth/api";
import {
  admin,
  bearer,
  deviceAuthorization,
  emailOTP,
  genericOAuth,
  oAuthProxy,
  organization,
} from "better-auth/plugins";
import { and, eq, isNull } from "drizzle-orm";
import { Stripe } from "stripe";

import { EMAIL_MODE, EMAIL_OFF_WARNING, sendEmail } from "../email/send-email.ts";
import { env } from "../env.ts";
import { APP_URL, VERCEL_PRODUCTION_URL } from "./app-url.ts";
import { claudeSignInOf, requireClaudeIssuer } from "./claude-sign-in.ts";
import { clientIpOptionsOf } from "./client-ip.ts";
import { isSlugCollision } from "./utils.ts";

const sendsEmail = EMAIL_MODE.kind !== "off";

if (!sendsEmail) {
  console.warn(`[email] ${EMAIL_OFF_WARNING}`);
}

const trustedOrigins = [APP_URL, "expo://"];

const emulatorUrl = env.NEXT_PUBLIC_GITHUB_EMULATOR_URL;

const claudeSignIn = claudeSignInOf(env);

/** Whether the login page offers Claude: only once the app has a Claude client. */
export const CLAUDE_SIGN_IN = claudeSignIn !== null;

const githubEmulator =
  emulatorUrl === undefined
    ? null
    : {
        authorizationUrl: `${emulatorUrl}/login/oauth/authorize`,
        clientId: "init-local-github",
        clientSecret: "init-local-github-secret",
        providerId: "github",
        tokenUrl: `${emulatorUrl}/login/oauth/access_token`,
        userInfoUrl: `${emulatorUrl}/user`,
      };

const genericProviders = [claudeSignIn, githubEmulator].filter((config) => config !== null);

const generateAvailableSlug = async (baseSlug: string, attempt = 0) => {
  const slug = attempt === 0 ? baseSlug : `${baseSlug}-${attempt}`;
  const org = await db.query.organization.findFirst({ where: { slug } });

  if (org) {
    return await generateAvailableSlug(baseSlug, attempt + 1);
  }

  return slug;
};

const MAX_SLUG_ATTEMPTS = 3;

const createPersonalOrganization = async (user: User) => {
  const baseSlug = slugify(user.name) || FALLBACK_ORGANIZATION_SLUG;

  for (let attempt = 1; ; attempt += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each attempt needs the previous one's collision
    const slug = await generateAvailableSlug(baseSlug);

    try {
      // oxlint-disable-next-line no-await-in-loop -- each attempt needs the previous one's collision
      return await getAuth().api.createOrganization({
        body: {
          metadata: {
            personal: true,
          },
          name: "Personal Organization",
          slug,
          userId: user.id,
        },
      });
    } catch (error) {
      if (attempt < MAX_SLUG_ATTEMPTS && isSlugCollision(error)) {
        continue;
      }

      throw error;
    }
  }
};

const createRequiredOrganization = async (user: User) => {
  try {
    return await createPersonalOrganization(user);
  } catch (error) {
    await db.delete(userSchema).where(eq(userSchema.id, user.id));
    throw error;
  }
};

const createDefaultOrganization = async (user: User) => {
  const createdOrganization = await createRequiredOrganization(user);

  try {
    await db
      .update(sessionSchema)
      .set({ activeOrganizationId: createdOrganization.id })
      .where(and(eq(sessionSchema.userId, user.id), isNull(sessionSchema.activeOrganizationId)));
  } catch (error) {
    logger.error("Failed to set the active organization on the signup session", error);
  }
};

const setActiveOrganization = async (session: { userId: string }) => {
  const firstOrg = await db.query.member.findFirst({ where: { userId: session.userId } });

  return {
    data: {
      ...session,
      activeOrganizationId: firstOrg?.organizationId,
    },
  };
};

// WARNING: better-auth checks no origin on a code's sign-in and answers success when its sender throws.
const guardSignInCodes = createAuthMiddleware(async (ctx) => {
  await requireClaudeIssuer(ctx);

  if (ctx.path === "/sign-in/email-otp") {
    await formCsrfMiddleware(ctx);
  }

  if (ctx.path === "/email-otp/send-verification-otp" && !sendsEmail) {
    throw APIError.from("SERVICE_UNAVAILABLE", {
      code: "EMAIL_DISABLED",
      message: "Sign-in by email is unavailable: this site sends no email.",
    });
  }
});

const createAuth = () =>
  betterAuth({
    advanced: {
      defaultCookieAttributes: {
        sameSite: "lax",
        secure: true,
      },
      ipAddress: clientIpOptionsOf(env),
    },
    baseURL: APP_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
    }),
    hooks: { before: guardSignInCodes },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => await setActiveOrganization(session),
        },
      },
      user: {
        create: {
          after: async (user) => {
            await createDefaultOrganization(user);
          },
        },
      },
    },
    plugins: [
      oAuthProxy({
        currentURL: APP_URL,
        productionURL: VERCEL_PRODUCTION_URL ?? APP_URL,
      }),
      expo(),
      bearer(),
      deviceAuthorization({
        expiresIn: "10m",
        interval: "5s",
        validateClient: (clientId) => clientId === COMMAND_CLIENT_ID,
        verificationUri: COMMAND_DEVICE_PATH,
      }),
      emailOTP({
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in" || !sendsEmail) {
            return;
          }

          await sendEmail({
            subject: "Your sign-in code",
            text: `Your sign-in code is ${otp}. It expires in 5 minutes. If you didn't ask for it, ignore this email.`,
            to: email,
          });
        },
      }),
      organization({
        ac,
        roles,
        sendInvitationEmail: async (data) => {
          await sendEmail({
            subject: `You've been invited to ${data.organization.name}`,
            text: `Accept the invitation: ${APP_URL}/auth/invitation/${data.id}`,
            to: data.email,
          });
        },
      }),
      admin(),
      stripe({
        createCustomerOnSignUp: false,
        stripeClient: new Stripe(env.STRIPE_SECRET_KEY),
        stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET,
        subscription: {
          authorizeReference: async ({ user, referenceId }) => {
            const membership = await db.query.member.findFirst({
              where: { organizationId: referenceId, userId: user.id },
            });

            return hasPermission(membership?.role, { billing: ["manage"] });
          },
          enabled: true,
          plans: [
            {
              name: "pro",
              priceId: env.STRIPE_PRO_PRICE_ID,
            },
          ],
        },
      }),
      ...(genericProviders.length === 0 ? [] : [genericOAuth({ config: genericProviders })]),
      nextCookies(),
    ],
    rateLimit: {
      customRules: { "/device/token": { max: 20, window: 60 } },
      enabled: true,
      max: 10,
      storage: "database",
      window: 60,
    },
    secret: env.BETTER_AUTH_SECRET,
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
      },
    },
    trustedOrigins,
  });

type Auth = ReturnType<typeof createAuth>;

export type Session = Auth["$Infer"]["Session"];

let instance: Auth | undefined;

/** better-auth, built on first use, so importing this module (a build, a prerender) constructs nothing. */
export const getAuth = () => {
  instance ??= createAuth();

  return instance;
};
