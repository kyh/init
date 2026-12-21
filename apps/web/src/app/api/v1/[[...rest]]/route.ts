import type { NextRequest } from "next/server";
import { appRouter, createORPCContext } from "@repo/service";
import { OpenAPIHandler } from "@orpc/openapi/fetch";

import { OPENAPI_PREFIX } from "#/orpc/openapi.ts";
import { logUnexpectedErrors } from "#/orpc/log-unexpected-errors.ts";
import { isCrossOrigin, jsonError } from "#/orpc/request.ts";

const handler = new OpenAPIHandler(appRouter, {
  clientInterceptors: [logUnexpectedErrors],
});

const handleRequest = async (req: NextRequest) => {
  if (isCrossOrigin(req)) {
    return jsonError(403, "FORBIDDEN", "Cross-origin request blocked.");
  }

  const { response } = await handler.handle(req, {
    context: await createORPCContext({ headers: req.headers }),
    prefix: OPENAPI_PREFIX,
  });

  return (
    response ?? jsonError(404, "NOT_FOUND", "No procedure matches this path. See /openapi.json.")
  );
};

export {
  handleRequest as DELETE,
  handleRequest as GET,
  handleRequest as PATCH,
  handleRequest as POST,
  handleRequest as PUT,
};
