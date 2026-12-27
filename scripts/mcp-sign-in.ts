import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { describeResponse } from "./app-session.ts";

const REDIRECT_URI = "http://127.0.0.1:33418/callback";

const deadline = () => AbortSignal.timeout(30_000);

const resourceMetadata = z.object({
  authorization_servers: z.tuple([z.url()], z.url()),
  resource: z.url(),
});

const serverMetadata = z.object({
  authorization_endpoint: z.url(),
  client_id_metadata_document_supported: z.literal(true),
  registration_endpoint: z.url(),
  token_endpoint: z.url(),
});

const redirection = z.object({ url: z.string() });

const readJson = async <T>(schema: z.ZodType<T>, response: Response) => {
  if (!response.ok) {
    throw new Error(`${response.url} failed: ${await describeResponse(response)}`);
  }

  return schema.parse(await response.json());
};

const callTool = async (
  baseUrl: string,
  name: string,
  args: Record<string, string>,
  token?: string,
) =>
  await fetch(`${baseUrl}/mcp`, {
    body: JSON.stringify({
      id: 1,
      jsonrpc: "2.0",
      method: "tools/call",
      params: { arguments: args, name },
    }),
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-protocol-version": "2025-11-25",
      ...(token !== undefined && { authorization: `Bearer ${token}` }),
    },
    method: "POST",
    signal: deadline(),
  });

/** Calls tools as an app holding `token`, and answers each call's HTTP status. A tool's own refusal throws. */
export const toolCaller =
  (baseUrl: string, token: string) => async (name: string, args: Record<string, string>) => {
    const response = await callTool(baseUrl, name, args, token);
    const body = await response.text();

    if (response.ok && body.includes('"isError":true')) {
      throw new Error(`${name} refused: ${body.slice(0, 400)}`);
    }

    return response.status;
  };

/** Calls an account tool with no token and follows the refusal to where an app signs in, as a client does. */
export const discoverSignIn = async (baseUrl: string) => {
  const refused = await callTool(baseUrl, "account_get", {});
  const challenge = refused.headers.get("www-authenticate") ?? "";
  const metadataUrl = /resource_metadata="(?<url>[^"]+)"/u.exec(challenge)?.groups?.url;

  if (refused.status !== 401 || metadataUrl === undefined) {
    throw new Error(`no way to sign in from ${await describeResponse(refused)} "${challenge}"`);
  }

  const { authorization_servers: servers, resource } = await readJson(
    resourceMetadata,
    await fetch(metadataUrl, { signal: deadline() }),
  );

  const { origin, pathname } = new URL(servers[0]);

  const server = await readJson(
    serverMetadata,
    await fetch(`${origin}/.well-known/oauth-authorization-server${pathname}`, {
      signal: deadline(),
    }),
  );

  return { ...server, resource };
};

type SignInServer = Awaited<ReturnType<typeof discoverSignIn>>;

/** Registers an app called `name` and builds the request it opens in the person's browser. */
export const requestSignIn = async (server: SignInServer, name: string) => {
  const { client_id: clientId } = await readJson(
    z.object({ client_id: z.string() }),
    await fetch(server.registration_endpoint, {
      body: JSON.stringify({
        client_name: name,
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
      signal: deadline(),
    }),
  );

  const verifier = randomBytes(32).toString("base64url");

  const query = new URLSearchParams({
    client_id: clientId,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    redirect_uri: REDIRECT_URI,
    resource: server.resource,
    response_type: "code",
    scope: "openid offline_access",
    state: randomBytes(16).toString("base64url"),
  });

  return {
    clientId,
    redirectUri: REDIRECT_URI,
    url: `${server.authorization_endpoint}?${query.toString()}`,
    verifier,
  };
};

const redeemCode = async (
  server: SignInServer,
  request: Awaited<ReturnType<typeof requestSignIn>>,
  returnedTo: string,
) => {
  const { access_token: token } = await readJson(
    z.object({ access_token: z.string() }),
    await fetch(server.token_endpoint, {
      body: new URLSearchParams({
        client_id: request.clientId,
        code: new URL(returnedTo).searchParams.get("code") ?? "",
        code_verifier: request.verifier,
        grant_type: "authorization_code",
        redirect_uri: request.redirectUri,
        resource: server.resource,
      }),
      method: "POST",
      signal: deadline(),
    }),
  );

  return token;
};

/** Connects a new app to the account `cookie` is signed in to, consent included. */
export const connectApp = async (baseUrl: string, cookie: string, server: SignInServer) => {
  const request = await requestSignIn(server, "Smoke test");

  const { url: consent } = await readJson(
    redirection,
    await fetch(request.url, {
      headers: { accept: "application/json", cookie },
      redirect: "manual",
      signal: deadline(),
    }),
  );

  const { pathname, search } = new URL(consent, baseUrl);

  if (pathname !== "/auth/consent") {
    throw new Error(`a signed-in person was sent to ${pathname}, not asked for consent`);
  }

  const { url: returnedTo } = await readJson(
    redirection,
    await fetch(`${baseUrl}/api/auth/oauth2/consent`, {
      body: JSON.stringify({ accept: true, oauth_query: search.slice(1) }),
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      method: "POST",
      signal: deadline(),
    }),
  );

  return { clientId: request.clientId, token: await redeemCode(server, request, returnedTo) };
};
