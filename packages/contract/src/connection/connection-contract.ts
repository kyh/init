import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { protectedBase } from "../base.ts";

const clientIdSchema = z
  .string()
  .min(1, "Client ID is required")
  .describe("The app's id: `clientId` in connection.list.");

export const connectionContract = {
  list: protectedBase
    .meta(
      openapi({
        description: "Lists the apps the caller allowed to act for them over MCP, newest first.",
        summary: "List connected apps",
        tags: ["Connection"],
      }),
    )
    .output(
      z.object({
        connections: z.array(
          z.object({
            clientId: z.string(),
            connectedAt: z.date().nullable(),
            name: z.string().nullable().describe("What the app calls itself. Nobody checks it."),
          }),
        ),
      }),
    ),
  revoke: protectedBase
    .errors({ NOT_FOUND: { message: "The app isn't connected to the caller's account" } })
    .meta(
      openapi({
        description:
          "Disconnects an app at once: it can no longer act for the caller until they allow it again.",
        summary: "Disconnect an app",
        tags: ["Connection"],
      }),
    )
    .input(z.object({ clientId: clientIdSchema }))
    .output(z.object({ clientId: z.string() })),
};
