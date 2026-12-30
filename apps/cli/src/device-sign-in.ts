import { COMMAND_CLIENT_ID } from "@repo/contract/command/command-sign-in";
import { z } from "zod";

import { COMMAND } from "./product.ts";

const DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

const SLOW_DOWN_SECONDS = 5;

const TOO_MANY = 429;

export class SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SignInError";
  }
}

export interface Network {
  readonly fetch: typeof fetch;
  readonly userAgent: string;
  readonly wait: (ms: number) => Promise<void>;
}

const askedSchema = z.object({
  device_code: z.string().min(1),
  expires_in: z.number().positive(),
  interval: z.number().positive().catch(SLOW_DOWN_SECONDS),
  user_code: z.string().min(1),
  verification_uri: z.url(),
  verification_uri_complete: z.url(),
});

export type DeviceAsk = z.infer<typeof askedSchema>;

const grantedSchema = z.object({ access_token: z.string().min(1) });

const refusedSchema = z.object({ error: z.string(), error_description: z.string().optional() });

const sessionSchema = z.object({ user: z.object({ email: z.string() }) }).nullable();

const authUrl = (site: string, route: string) => new URL(`/api/auth${route}`, site);

const bodyOf = async (response: Response) => {
  try {
    const body: unknown = await response.json();

    return body;
  } catch {
    return null;
  }
};

export const askDeviceCode = async (network: Network, site: string) => {
  const response = await network.fetch(authUrl(site, "/device/code"), {
    body: new URLSearchParams({ client_id: COMMAND_CLIENT_ID }),
    headers: { "user-agent": network.userAgent },
    method: "POST",
  });

  const asked = askedSchema.safeParse(await bodyOf(response));

  if (!response.ok || !asked.success) {
    throw new SignInError(`${site} didn't offer a sign-in code. Check the address and try again.`);
  }

  return asked.data;
};

type Polled =
  | { readonly kind: "granted"; readonly bearer: string }
  | { readonly kind: "pending" | "slow-down" | "denied" | "expired" }
  | { readonly kind: "refused"; readonly code: string };

// if: init-docs
/** Each error code the device-token endpoint answers with, and what the command does next. */
export const BY_CODE = {
  // else: const BY_CODE = {
  // end: init-docs
  access_denied: { kind: "denied" },
  authorization_pending: { kind: "pending" },
  expired_token: { kind: "expired" },
  server_error: { kind: "pending" },
  slow_down: { kind: "slow-down" },
} satisfies Record<string, Polled>;

const isKnownCode = (code: string): code is keyof typeof BY_CODE => Object.hasOwn(BY_CODE, code);

const polledOfCode = (code: string) =>
  isKnownCode(code) ? BY_CODE[code] : ({ code, kind: "refused" } satisfies Polled);

const pollOnce = async (network: Network, site: string, deviceCode: string) => {
  const response = await network
    .fetch(authUrl(site, "/device/token"), {
      body: JSON.stringify({
        client_id: COMMAND_CLIENT_ID,
        device_code: deviceCode,
        grant_type: DEVICE_GRANT,
      }),
      headers: { "content-type": "application/json", "user-agent": network.userAgent },
      method: "POST",
    })
    .catch(() => null);

  if (response === null || response.status === TOO_MANY) {
    return { kind: "slow-down" } satisfies Polled;
  }

  const body = await bodyOf(response);
  const granted = grantedSchema.safeParse(body);

  if (response.ok && granted.success) {
    return { bearer: granted.data.access_token, kind: "granted" } satisfies Polled;
  }

  const refused = refusedSchema.safeParse(body);

  return refused.success
    ? polledOfCode(refused.data.error)
    : ({ kind: "pending" } satisfies Polled);
};

const RAN_OUT = `That sign-in code ran out. Run \`${COMMAND} sign-in\` again.`;

const pollUntilSettled = async (
  network: Network,
  site: string,
  deviceCode: string,
  wait: { readonly interval: number; readonly left: number },
) => {
  if (wait.interval > wait.left) {
    throw new SignInError(RAN_OUT);
  }

  await network.wait(wait.interval * 1000);
  const polled = await pollOnce(network, site, deviceCode);
  const left = wait.left - wait.interval;

  switch (polled.kind) {
    case "granted": {
      return polled.bearer;
    }

    case "pending": {
      return await pollUntilSettled(network, site, deviceCode, { interval: wait.interval, left });
    }

    case "slow-down": {
      return await pollUntilSettled(network, site, deviceCode, {
        interval: wait.interval + SLOW_DOWN_SECONDS,
        left,
      });
    }

    case "denied": {
      throw new SignInError("Signing in was turned down on the site.");
    }

    case "expired": {
      throw new SignInError(RAN_OUT);
    }

    case "refused": {
      throw new SignInError(
        `The site refused that sign-in code (${polled.code}). Run \`${COMMAND} sign-in\` again.`,
      );
    }

    default: {
      return polled satisfies never;
    }
  }
};

/**
 * Polls the device-token endpoint every `interval` seconds until the person decides, slowing down
 * when asked or when no answer came (RFC 8628, section 3.5), and never polls once the code has
 * expired.
 */
export const awaitBearer = async (network: Network, site: string, ask: DeviceAsk) =>
  await pollUntilSettled(network, site, ask.device_code, {
    interval: ask.interval,
    left: ask.expires_in,
  });

const sessionOf = async (response: Response) => {
  try {
    return sessionSchema.safeParse(await response.json());
  } catch {
    return null;
  }
};

type SessionCheck =
  | { readonly kind: "signed-in"; readonly email: string }
  | { readonly kind: "signed-out" | "unknown" };

export const checkSession = async (network: Network, site: string, bearer: string) => {
  const response = await network
    .fetch(authUrl(site, "/get-session"), {
      headers: { authorization: `Bearer ${bearer}`, "user-agent": network.userAgent },
    })
    .catch(() => null);

  const session = response?.ok === true ? await sessionOf(response) : null;

  if (session === null || !session.success) {
    return { kind: "unknown" } satisfies SessionCheck;
  }

  return session.data === null
    ? ({ kind: "signed-out" } satisfies SessionCheck)
    : ({ email: session.data.user.email, kind: "signed-in" } satisfies SessionCheck);
};
