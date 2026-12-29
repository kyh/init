import { refuseUnknownArguments } from "#/lib/agent/mcp-arguments.ts";
import { guideErrors } from "#/lib/agent/mcp-guidance.ts";
import { logUnexpectedErrors } from "#/orpc/log-unexpected-errors.ts";

/** What every `/mcp` tool call goes through, outermost first. */
export const toolInterceptors = [guideErrors, refuseUnknownArguments, logUnexpectedErrors];
