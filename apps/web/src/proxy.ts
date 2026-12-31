import type { NextRequest } from "next/server.js";
import { NextResponse } from "next/server.js";
import { getSessionCookie } from "better-auth/cookies";

import { negotiateMediaType, notAcceptableBody } from "#/lib/agent/accept.ts";

const MARKDOWN_ROUTE_PREFIX = "/api/markdown"; // if: docs or legal or marketing

const redirectSignedOut = (request: NextRequest) => {
  const sessionCookie = getSessionCookie(request);

  if (sessionCookie !== null && sessionCookie !== "") {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
  const login = new URL("/auth/login", request.url);
  login.searchParams.set("nextPath", `${pathname}${search}`);

  return NextResponse.redirect(login);
};

// if: docs or legal or marketing
const isDashboard = (pathname: string) =>
  pathname === "/dashboard" || pathname.startsWith("/dashboard/");

const markdownRewrite = (request: NextRequest) => {
  const url = request.nextUrl.clone();
  url.pathname = `${MARKDOWN_ROUTE_PREFIX}${url.pathname === "/" ? "" : url.pathname}`;

  return NextResponse.rewrite(url);
};

const notAcceptable = (accept: string | null) =>
  new NextResponse(notAcceptableBody(accept), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
      Vary: "Accept",
    },
    status: 406,
  });

const varyOnAccept = (response: NextResponse) => {
  response.headers.set("Vary", "Accept");

  return response;
};

/**
 * Markdown for Agents: a page request is negotiated on `Accept` (RFC 9110 §12.5.1). One that
 * prefers `text/markdown` is rewritten to the markdown route, which answers with Markdown (a
 * Markdown 404 for unknown paths); one that rules out both HTML and Markdown gets a 406.
 * Every negotiated answer is marked `Vary: Accept`, but Next's page handler replaces `Vary` on
 * the HTML ones, so only the Markdown and 406 answers reach the client with it.
 * Dashboard requests go through the sign-in gate instead.
 */
export const proxy = (request: NextRequest) => {
  if (isDashboard(request.nextUrl.pathname)) {
    return redirectSignedOut(request);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const accept = request.headers.get("accept");
  const mediaType = negotiateMediaType(accept);

  if (mediaType === null) {
    return notAcceptable(accept);
  }

  return varyOnAccept(
    mediaType === "text/markdown" ? markdownRewrite(request) : NextResponse.next(),
  );
};
// else: export { redirectSignedOut as proxy };
// end: docs or legal or marketing

// if: docs or legal or marketing
/**
 * Dashboard routes always reach the proxy, for the sign-in gate. Otherwise only
 * requests whose Accept mentions markdown reach it, so HTML views pay nothing;
 * any other Accept gets HTML unnegotiated, which RFC 9110 §12.4.1 allows.
 * Next and Vercel compile `has` values to anchored, case-sensitive regexes,
 * hence the per-character case classes. The app, auth and API routes and
 * single-representation files are excluded.
 */
export const config = {
  // else: export const config = {
  // end: docs or legal or marketing
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    // if: docs or legal or marketing
    {
      has: [{ key: "accept", type: "header", value: ".*[Mm][Aa][Rr][Kk][Dd][Oo][Ww][Nn].*" }],
      source:
        // if: mcp
        "/((?!api/|_next/|_vercel/|auth/|dashboard|favicon/|assets/|\\.well-known/|llms\\.txt$|robots\\.txt$|sitemap\\.xml$|openapi\\.json$|mcp$|og\\.jpg$|og/|logo).*)",
      // else: "/((?!api/|_next/|_vercel/|auth/|dashboard|favicon/|assets/|\\.well-known/|llms\\.txt$|robots\\.txt$|sitemap\\.xml$|openapi\\.json$|og\\.jpg$|og/|logo).*)",
      // end: mcp
    },
    // end: docs or legal or marketing
  ],
};
