import { generateOpenAPIDocument } from "#/orpc/openapi.ts";

export const GET = async () => Response.json(await generateOpenAPIDocument());
