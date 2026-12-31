import { randomUUID } from "node:crypto";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { expo } from "@better-auth/expo";
import { mcp } from "@better-auth/mcp";
import { stripe } from "@better-auth/stripe";
import { COMMAND_CLIENT_ID, COMMAND_DEVICE_PATH } from "@repo/contract/command/command-sign-in";
import { ac, roles, hasPermission } from "@repo/permissions";
import { FALLBACK_ORGANIZATION_SLUG, slugify } from "@repo/permissions/slug";
import { db } from "@repo/db/drizzle-client";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware, formCsrfMiddleware } from "better-auth/api";
import {
  admin,
  bearer,
  deviceAuthorization,
  emailOTP,
  genericOAuth,
  jwt,
  oAuthProxy,
  organization,
} from "better-auth/plugins";
import { Stripe } from "stripe";
import { z } from "zod";

import { EMAIL_MODE, EMAIL_OFF_WARNING, sendEmail } from "../email/send-email.ts";
import { env } from "../env.ts";
import { APP_URL, VERCEL_PRODUCTION_URL } from "./app-url.ts";
import { callerSession } from "./as-caller.ts";
import { closeOtherCheckouts, keepOneCheckout } from "./checkout.ts";
import { chatgptSignInOf, requireChatGPTIssuer } from "./chatgpt-sign-in.ts";
import { claudeSignInOf, requireClaudeIssuer } from "./claude-sign-in.ts";
import { clientIpOptionsOf } from "./client-ip.ts";
import { isSlugCollision } from "./utils.ts";

const sendsEmail = EMAIL_MODE.kind !== "off";

if (!sendsEmail) {
  console.warn(`[email] ${EMAIL_OFF_WARNING}`);
}

const SIGN_IN_CODE_MINUTES = 5;
const SESSION_DAYS = 7;
const INVITATION_HOURS = 48; // if: organizations

const trustedOrigins = [
  APP_URL,
  "expo://", // if: mobile
];

const claudeSignIn = claudeSignInOf(env);

/** Whether the login page offers Claude: only once the app has a Claude client. */
export const CLAUDE_SIGN_IN = claudeSignIn !== null;

const chatgptSignIn = chatgptSignInOf(env);

/** Whether the login page offers ChatGPT: only once the app has an OpenAI client. */
export const CHATGPT_SIGN_IN = chatgptSignIn !== null;

const openIdProviders = [claudeSignIn, chatgptSignIn].filter((provider) => provider !== null);

// if: mcp
/** Who issues an MCP client's access tokens. */
export const AUTH_ISSUER = `${APP_URL}/api/auth`;

/** The MCP server, which every one of those tokens is bound to. */
export const MCP_RESOURCE = `${APP_URL}/mcp`;
// end: mcp

// if: organizations
const generateAvailableSlug = async (baseSlug: string, attempt = 0) => {
  const slug = attempt === 0 ? baseSlug : `${baseSlug}-${attempt}`;
  const org = await db.query.organization.findFirst({ where: { slug } });

  if (org) {
    return await generateAvailableSlug(baseSlug, attempt + 1);
  }

  return slug;
};

const MAX_SLUG_ATTEMPTS = 3;

const slugFor = async (baseSlug: string, attempt: number) =>
  attempt === 1 ? await generateAvailableSlug(baseSlug) : `${baseSlug}-${randomUUID().slice(0, 8)}`;

const createPersonalOrganization = async (user: { id: string; name: string }, attempt = 1) => {
  const slug = await slugFor(slugify(user.name) || FALLBACK_ORGANIZATION_SLUG, attempt);

  try {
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
      return await createPersonalOrganization(user, attempt + 1);
    }

    throw error;
  }
};

const activeOrganizationIdOf = async (userId: string) => {
  const user = await db.query.user.findFirst({
    where: { id: userId },
    with: { members: { limit: 1 } },
  });

  if (!user) {
    throw new Error(`No user ${userId} to start a session for`);
  }

  const [membership] = user.members;

  if (membership) {
    return membership.organizationId;
  }

  const created = await createPersonalOrganization(user);

  return created.id;
};
// end: organizations

// WARNING: better-auth checks no origin on a code's sign-in and answers success when its sender throws.
const guardSignInCodes = createAuthMiddleware(async (ctx) => {
  await requireClaudeIssuer(ctx);
  await requireChatGPTIssuer(ctx);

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

// if: billing
interface Billing {
  proPriceId: string;
  stripeClient: Stripe;
}

// if: organizations
const organizationCustomerSchema = z.object({ customerType: z.literal("organization") });

const stripeCustomerSchema = z.object({ stripeCustomerId: z.string() });

const closeCheckouts =
  (stripeClient: Stripe) =>
  async ({ organization: deleting }: { organization: { id: string } }) => {
    if (stripeCustomerSchema.safeParse(deleting).success) {
      await closeOtherCheckouts(stripeClient, { client_reference_id: deleting.id });
    }
  };
// end: organizations

/** The app's better-auth, billing through the Stripe it is given. Everything but a test wants `getAuth`. */
export const createAuth = ({ proPriceId, stripeClient }: Billing) =>
  // else: const createAuth = () =>
  // end: billing
  betterAuth({
    advanced: {
      defaultCookieAttributes: {
        sameSite: "lax",
        secure: true,
      },
      ipAddress: clientIpOptionsOf(env),
    },
    baseURL: APP_URL,
    // if: mcp
    // WARNING: the jwt plugin's /token gives any session a token nobody consented to. The OAuth server's own is /oauth2/token.
    disabledPaths: ["/token"],
    // end: mcp
    database: drizzleAdapter(db, {
      provider: "pg",
    }),
    hooks: {
      after: keepOneCheckout(stripeClient), // if: billing
      before: guardSignInCodes,
    },
    session: { expiresIn: SESSION_DAYS * 24 * 60 * 60 },
    // if: organizations
    databaseHooks: {
      session: {
        create: {
          // WARNING: create the organization here, not in user.create.after: a server that dies mid-sign-up never runs that again, and the next sign-in does run this.
          before: async (session) => ({
            data: { activeOrganizationId: await activeOrganizationIdOf(session.userId) },
          }),
        },
      },
    },
    // end: organizations
    plugins: [
      oAuthProxy({
        currentURL: APP_URL,
        productionURL: VERCEL_PRODUCTION_URL ?? APP_URL,
      }),
      callerSession(), // if: billing or organizations
      expo(), // if: mobile
      // if: cli
      bearer(),
      deviceAuthorization({
        expiresIn: "10m",
        interval: "5s",
        validateClient: (clientId) => clientId === COMMAND_CLIENT_ID,
        verificationUri: COMMAND_DEVICE_PATH,
      }),
      // end: cli
      emailOTP({
        expiresIn: SIGN_IN_CODE_MINUTES * 60,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in" || !sendsEmail) {
            return;
          }

          await sendEmail({
            subject: "Your sign-in code",
            text: `Your sign-in code is ${otp}. It expires in ${SIGN_IN_CODE_MINUTES} minutes. If you didn't ask for it, ignore this email.`,
            to: email,
          });
        },
      }),
      // if: organizations
      organization({
        ac,
        invitationExpiresIn: INVITATION_HOURS * 60 * 60,
        // if: billing
        organizationHooks: {
          // WARNING: the plugin refuses only a live subscription, and an open checkout can still be paid. Close them before, to refuse when one was paid, and after, for one opened meanwhile.
          afterDeleteOrganization: async (data) => {
            try {
              await closeCheckouts(stripeClient)(data);
            } catch (error) {
              // WARNING: never rethrow: the organization is gone, so its deletion would be reported as failed and could not be retried.
              console.error(
                `[billing] Check Stripe for checkouts of deleted organization ${data.organization.id}`,
                error,
              );
            }
          },
          beforeDeleteOrganization: closeCheckouts(stripeClient),
        },
        // end: billing
        roles,
        sendInvitationEmail: async (data) => {
          await sendEmail({
            subject: `You've been invited to ${data.organization.name}`,
            text: `Accept the invitation: ${APP_URL}/auth/invitation/${data.id}`,
            to: data.email,
          });
        },
      }),
      // end: organizations
      admin(),
      // if: billing
      stripe({
        createCustomerOnSignUp: false,
        organization: { enabled: true }, // if: organizations
        stripeClient,
        stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET,
        subscription: {
          // if: organizations
          authorizeReference: async ({ action, user, referenceId }, ctx) => {
            // WARNING: without customerType the plugin bills the caller for the organization's subscription.
            if (!organizationCustomerSchema.safeParse({ ...ctx.query, ...ctx.body }).success) {
              throw APIError.from("BAD_REQUEST", {
                code: "ORGANIZATION_CUSTOMER_REQUIRED",
                message: "Reload the page to manage this organization's billing.",
              });
            }

            const membership = await db.query.member.findFirst({
              where: { organizationId: referenceId, userId: user.id },
            });

            return action === "list-subscription"
              ? membership !== undefined
              : hasPermission(membership?.role, { billing: ["manage"] });
          },
          // end: organizations
          enabled: true,
          plans: [
            {
              name: "pro",
              priceId: proPriceId,
            },
          ],
        },
      }),
      // end: billing
      // if: mcp
      jwt({ disableSettingJwtHeader: true, jwt: { issuer: AUTH_ISSUER } }),
      mcp({
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        consentPage: "/auth/consent",
        loginPage: "/auth/login",
        resource: MCP_RESOURCE,
      }),
      cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
      // end: mcp
      ...(openIdProviders.length === 0 ? [] : [genericOAuth({ config: openIdProviders })]),
      nextCookies(),
    ],
    rateLimit: {
      // if: cli or mcp
      customRules: {
        "/.well-known/**": false, // if: mcp
        "/device/token": { max: 20, window: 60 }, // if: cli
      },
      // end: cli or mcp
      enabled: true,
      max: 10,
      storage: "database",
      window: 60,
    },
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins,
  });

type Auth = ReturnType<typeof createAuth>;

export type Session = Auth["$Infer"]["Session"];

let instance: Auth | undefined;

/** better-auth, built on first use, so importing this module (a build, a prerender) constructs nothing. */
export const getAuth = () => {
  instance ??= createAuth(
    // if: billing
    {
      proPriceId: env.STRIPE_PRO_PRICE_ID,
      stripeClient: new Stripe(env.STRIPE_SECRET_KEY),
    },
    // end: billing
  );

  return instance;
};
