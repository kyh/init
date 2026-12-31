import { OPENAPI_PREFIX } from "#/orpc/openapi.ts";
import { siteConfig } from "#/lib/site-config.ts";

/**
 * API catalog for automated discovery (RFC 9727), serialized as a linkset
 * (RFC 9264) with media type application/linkset+json.
 *
 * The anchor is the REST view of the oRPC router. The RPC transport at
 * /api/orpc is the app's own client protocol, so it isn't listed.
 */
export const GET = () => {
  const linkset = {
    linkset: [
      {
        anchor: `${siteConfig.url}${OPENAPI_PREFIX}`,
        "service-desc": [
          {
            href: `${siteConfig.url}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        // if: docs
        "service-doc": [
          {
            // if: init-docs
            href: `${siteConfig.url}/docs/architecture/api`,
            // else: href: `${siteConfig.url}/docs`,
            // end: init-docs
            title: "API documentation",
            type: "text/html",
          },
        ],
        // end: docs
        status: [{ href: `${siteConfig.url}/api/health` }],
      },
    ],
  };

  return new Response(JSON.stringify(linkset, null, 2), {
    headers: { "Content-Type": "application/linkset+json" },
  });
};
