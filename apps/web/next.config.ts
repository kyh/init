import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";

// WARNING: frame-ancestors stays the only CSP directive: a strict script-src needs per-request nonces, which cacheComponents' prerendered shells cannot carry.
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
];

const withMDX = createMDX(); // if: docs or legal or marketing

const config: NextConfig = {
  agentRules: false,
  cacheComponents: true,
  experimental: {
    agentUpgrade: false,
    staleTimes: { dynamic: Infinity, static: Infinity },
  },
  headers: () => {
    const link = [
      '</.well-known/api-catalog>; rel="api-catalog"',
      '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
      // if: docs
      // if: init
      '</docs/architecture/api>; rel="service-doc"; type="text/html"',
      // else: '</docs>; rel="service-doc"; type="text/html"',
      // end: init
      // end: docs
      '</llms.txt>; rel="alternate"; type="text/plain"', // if: docs or legal or marketing
    ].join(", ");

    return [
      { headers: SECURITY_HEADERS, source: "/:path*" },
      { headers: [{ key: "Link", value: link }], source: "/" },
    ];
  },
  images: {
    localPatterns: [{ pathname: "/assets/**" }],
    remotePatterns: [{ hostname: "**.public.blob.vercel-storage.com", protocol: "https" }],
  },
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"], // if: docs or legal or marketing
  partialPrefetching: true,
  // if: init
  redirects: () => [
    { destination: "/docs", permanent: true, source: "/docs/overview/introduction" },
    {
      destination: "/docs/scale/user-growth",
      permanent: true,
      source: "/docs/scale/user-feedback",
    },
  ],
  // end: init
  // if: marketing
  // else: redirects: () => [{ destination: "/dashboard", permanent: false, source: "/" }],
  // end: marketing
  transpilePackages: [
    "@repo/contract",
    "@repo/db",
    "@repo/permissions",
    "@repo/service",
    "@repo/ui",
  ],
};

// if: docs or legal or marketing
export default withMDX(config);
// else: export default config;
// end: docs or legal or marketing
