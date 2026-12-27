import { getAuth } from "@repo/service/auth/auth";

/** Where an MCP client finds out how to sign in: better-auth serves what it publishes there. */
export const GET = async (request: Request) => await getAuth().handler(request);
export const HEAD = GET;
