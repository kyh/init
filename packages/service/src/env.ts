import { z } from "zod";

const optionalText = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();

    return trimmed === "" ? undefined : trimmed;
  });

const textOr = (fallback: string) => optionalText.transform((value) => value ?? fallback);

const LOOPBACK = /^(?:(?:.+\.)?localhost|127(?:\.\d+){3}|\[::1\])$/u;

const isSecureOrigin = (value: string) => {
  const { hostname, protocol } = new URL(value);

  return protocol === "https:" || LOOPBACK.test(hostname);
};

const origin = optionalText.pipe(
  z
    .url({ protocol: /^https?$/u })
    .refine(isSecureOrigin, "Must be https, except on localhost: sign-in needs a secure origin")
    .transform((url) => new URL(url).origin)
    .optional(),
);

const port = optionalText.pipe(
  z
    .string()
    .regex(/^\d{1,5}$/u, "PORT must be a port number")
    .optional(),
);

const configSchema = z.object({
  BETTER_AUTH_SECRET: optionalText,
  BETTER_AUTH_URL: origin,

  CHATGPT_CLIENT_ID: optionalText,
  CHATGPT_CLIENT_SECRET: optionalText,

  CLAUDE_CLIENT_ID: optionalText,
  CLAUDE_CLIENT_SECRET: optionalText,

  EMAIL_FROM: textOr("onboarding@resend.dev"),

  PORT: port,

  RESEND_API_KEY: optionalText,

  // if: billing
  STRIPE_PRO_PRICE_ID: textOr(""),
  STRIPE_SECRET_KEY: textOr("sk_test_placeholder"),
  STRIPE_WEBHOOK_SECRET: textOr(""),
  // end: billing
});

const platformSchema = z.object({
  NODE_ENV: optionalText,
  VERCEL: optionalText,
  VERCEL_ENV: optionalText,
  VERCEL_PROJECT_PRODUCTION_URL: optionalText,
  VERCEL_URL: optionalText,
});

const envSchema = z.object({ ...configSchema.shape, ...platformSchema.shape });

export const ENV_KEYS = configSchema.keyof().options;

export const PLATFORM_ENV_KEYS = platformSchema.keyof().options;

export const parseEnv = (source: NodeJS.ProcessEnv) => envSchema.parse(source);

export const env = parseEnv(process.env);
