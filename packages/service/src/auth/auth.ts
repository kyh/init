import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { expo } from "@better-auth/expo";
import { stripe } from "@better-auth/stripe";
import { COMMAND_CLIENT_ID, COMMAND_DEVICE_PATH } from "@repo/contract/command/command-sign-in";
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
  oAuthProxy,
} from "better-auth/plugins";
import { Stripe } from "stripe";

import { EMAIL_MODE, EMAIL_OFF_WARNING, sendEmail } from "../email/send-email.ts";
import { env } from "../env.ts";
import { APP_URL, VERCEL_PRODUCTION_URL } from "./app-url.ts";
import { keepOneCheckout } from "./checkout.ts";
import { claudeSignInOf, requireClaudeIssuer } from "./claude-sign-in.ts";
import { clientIpOptionsOf } from "./client-ip.ts";

const sendsEmail = EMAIL_MODE.kind !== "off";

if (!sendsEmail) {
  console.warn(`[email] ${EMAIL_OFF_WARNING}`);
}

const SIGN_IN_CODE_MINUTES = 5;
const SESSION_DAYS = 7;

const trustedOrigins = [APP_URL, "expo://"];

const claudeSignIn = claudeSignInOf(env);

/** Whether the login page offers Claude: only once the app has a Claude client. */
export const CLAUDE_SIGN_IN = claudeSignIn !== null;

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

interface Billing {
  proPriceId: string;
  stripeClient: Stripe;
}

/** The app's better-auth, billing through the Stripe it is given. Everything but a test wants `getAuth`. */
export const createAuth = ({ proPriceId, stripeClient }: Billing) =>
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
    hooks: { after: keepOneCheckout(stripeClient), before: guardSignInCodes },
    session: { expiresIn: SESSION_DAYS * 24 * 60 * 60 },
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
      admin(),
      stripe({
        createCustomerOnSignUp: false,
        stripeClient,
        stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET,
        subscription: {
          enabled: true,
          plans: [
            {
              name: "pro",
              priceId: proPriceId,
            },
          ],
        },
      }),
      ...(claudeSignIn === null ? [] : [genericOAuth({ config: [claudeSignIn] })]),
      nextCookies(),
    ],
    rateLimit: {
      customRules: {
        "/device/token": { max: 20, window: 60 },
        "/subscription/list": { max: 60, window: 60 },
      },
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
  instance ??= createAuth({
    proPriceId: env.STRIPE_PRO_PRICE_ID,
    stripeClient: new Stripe(env.STRIPE_SECRET_KEY),
  });

  return instance;
};
