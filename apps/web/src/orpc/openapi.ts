import { appRouter } from "@repo/service";
import { OpenAPIGenerator } from "@orpc/openapi";
import { ZodToJsonSchemaConverter } from "@orpc/zod";

import { siteConfig } from "#/lib/site-config.ts";

export const OPENAPI_PREFIX = "/api/v1";

const DEPRECATION_OVERLAP_DAYS = 90;

const generator = new OpenAPIGenerator({ converters: [new ZodToJsonSchemaConverter()] });

const errorRef = { $ref: "#/components/schemas/Error" };

const errorResponse = (description: string) => ({
  content: { "application/json": { schema: errorRef } },
  description,
});

const routeResponses = {
  403: errorResponse("A browser request from another origin (`FORBIDDEN`)."),
  500: errorResponse("An unexpected server fault (`INTERNAL_SERVER_ERROR`)."),
};

const isPathPattern = (key: string): key is `/${string}` => key.startsWith("/");

const httpMethods: ("delete" | "get" | "patch" | "post" | "put")[] = [
  "delete",
  "get",
  "patch",
  "post",
  "put",
];

const description = `The ${siteConfig.name} app API: the same procedures the app's own clients call, served as JSON over HTTP.

Every operation is a \`POST\` with a JSON body. Every error is a JSON \`Error\` object with a machine-readable \`code\`.

**Authentication.** Operations with a security scheme need a better-auth session, obtained by signing in (\`POST /api/auth/sign-in/email-otp\` with an emailed code). Send its cookie, or its token as \`Authorization: Bearer <token>\`. There are no API keys or scopes; \`waitlist.join\` is public. An MCP client signs in over OAuth instead, and its token works on \`/mcp\` alone, where every operation here is a tool. Browser requests from other origins are refused.

**Versioning.** v1 is stable: it only gains backward-compatible changes (new operations, new optional input fields, new output fields). A breaking change ships as \`/api/v2\`, and v1 keeps serving for at least ${DEPRECATION_OVERLAP_DAYS} days afterwards. During that overlap v1 responses carry \`Deprecation\` (RFC 9745) and \`Sunset\` (RFC 8594) headers with a \`Link\` to the migration guide.`;

export const generateOpenAPIDocument = async () => {
  const document = await generator.generate(appRouter, {
    base: {
      components: {
        schemas: {
          Error: {
            description:
              "Every error body, from a procedure or from the route in front of it. Branch on `code`; `message` is for humans.",
            properties: {
              code: {
                description: "Stable machine-readable code, e.g. `UNAUTHORIZED` or `NOT_FOUND`.",
                type: "string",
              },
              data: { description: "Extra detail some errors carry." },
              defined: {
                description:
                  "True when the operation declares this code, so its shape is documented on the operation.",
                type: "boolean",
              },
              message: { description: "Human-readable explanation.", type: "string" },
            },
            required: ["code", "defined", "message"],
            type: "object",
          },
        },
        securitySchemes: {
          bearer: {
            description:
              "The session's token, which signing in answers as `token` and the command keeps. It lasts as long as the session.",
            scheme: "bearer",
            type: "http",
          },
          session: {
            description:
              "First-party better-auth session cookie, set by signing in (`POST /api/auth/sign-in/email-otp` with an emailed code).",
            in: "cookie",
            name: `${siteConfig.url.startsWith("https://") ? "__Secure-" : ""}better-auth.session_token`,
            type: "apiKey",
          },
        },
      },
      externalDocs: { description: "API guide", url: `${siteConfig.url}/docs/architecture/api` },
      info: {
        contact: { email: siteConfig.email, url: `${siteConfig.url}/contact` },
        description,
        license: { name: "MIT", url: "https://opensource.org/licenses/MIT" },
        termsOfService: `${siteConfig.url}/terms`,
        title: `${siteConfig.name} API`,
        version: "1.0.0",
        "x-api-lifecycle": {
          deprecationPolicy: `Breaking changes ship as a new major version at /api/v2. The previous version keeps serving for at least ${DEPRECATION_OVERLAP_DAYS} days, and its responses carry Deprecation (RFC 9745) and Sunset (RFC 8594) headers during that time.`,
          status: "stable",
          version: "v1",
        },
      },
      servers: [{ url: `${siteConfig.url}${OPENAPI_PREFIX}` }],
      tags: [
        { description: "The caller's own profile.", name: "Account" },
        { description: "The organization's plan, paid on Stripe's own pages.", name: "Billing" },
        { description: "The apps that act for the caller over MCP.", name: "Connection" },
        { description: "Joining an organization by invitation.", name: "Invitation" },
        { description: "Who is in an organization, and as what.", name: "Member" },
        {
          description: "The caller's organizations and their membership.",
          name: "Organization",
        },
        { description: "Example CRUD scoped to an organization.", name: "Todo" },
        { description: "Pre-launch email signups; public.", name: "Waitlist" },
      ],
    },
    errorResponseBodySchema: (definedErrors) => ({
      allOf: [errorRef],
      properties: { code: { enum: definedErrors.map(({ code }) => code) } },
    }),
    version: "3.1.1",
  });

  if (document.components?.schemas) {
    document.components.schemas = Object.fromEntries(
      Object.entries(document.components.schemas).filter(([name]) => name !== "UndefinedError"),
    );
  }

  const paths = document.paths ?? {};

  for (const pattern of Object.keys(paths).filter(isPathPattern)) {
    const item = paths[pattern];

    for (const method of httpMethods) {
      const operation = item?.[method];

      if (operation) {
        operation.responses = { ...routeResponses, ...operation.responses };
      }
    }
  }

  return document;
};
