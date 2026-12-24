import type { NextConfig } from "next";
import { createMDX } from "fumadocs-mdx/next";

import { isProduction } from "./src/lib/env.ts";

type ImageConfig = NonNullable<NextConfig["images"]>;

type RemotePatterns = NonNullable<ImageConfig["remotePatterns"]>;

const getRemotePatterns = () => {
  const remotePatterns: RemotePatterns = [
    {
      hostname: "**.public.blob.vercel-storage.com",
      protocol: "https",
    },
  ];

  if (!isProduction) {
    remotePatterns.push(
      {
        hostname: "127.0.0.1",
        protocol: "http",
      },
      {
        hostname: "localhost",
        protocol: "http",
      },
    );
  }

  return remotePatterns;
};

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

const withMDX = createMDX();

const config: NextConfig = {
  agentRules: false,
  cacheComponents: true,
  experimental: {
    staleTimes: { dynamic: Infinity, static: Infinity },
  },
  headers: () => {
    const link = [
      '</.well-known/api-catalog>; rel="api-catalog"',
      '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
      '</docs/architecture/api>; rel="service-doc"; type="text/html"',
      '</llms.txt>; rel="alternate"; type="text/plain"',
    ].join(", ");

    return [
      { headers: SECURITY_HEADERS, source: "/:path*" },
      { headers: [{ key: "Link", value: link }], source: "/" },
    ];
  },
  images: {
    localPatterns: [{ pathname: "/assets/**" }],
    remotePatterns: getRemotePatterns(),
  },
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  partialPrefetching: true,
  transpilePackages: [
    "@repo/contract",
    "@repo/db",
    "@repo/permissions",
    "@repo/service",
    "@repo/ui",
  ],
};

export default withMDX(config);
