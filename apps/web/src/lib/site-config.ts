import { siteUrl } from "./env.ts";

export const siteConfig = {
  author: { name: "Kaiyu Hsu", url: "https://kyh.io" },
  description: "An AI native starter kit to build, launch, and scale your next project.",
  email: "kai@kyh.io",
  name: "Init",
  // if: init
  ogImage: "/og.jpg",
  ogImageAlt:
    "The Init rocket logo above the tagline: An AI native starter kit to build, launch, and scale your next project.",
  /** Recorded from a built scene by `pnpm -F @repo/web og:video` (scripts/og-video); og.jpg is its poster frame. */
  ogVideo: {
    duration: "PT6.5S",
    height: 630,
    uploadDate: "2026-10-27",
    url: "/og/og.mp4",
    width: 1200,
  },
  // else: ogImage: "/og/image.png",
  // else: ogImageAlt: "The Init logo, name and tagline.",
  // end: init
  repository: "https://github.com/kyh/init", // if: legal or marketing
  // if: marketing
  // if: init
  sameAs: ["https://github.com/kyh/init", "https://twitter.com/kaiyuhsu"],
  // else: sameAs: ["https://github.com/kyh/init"],
  // end: init
  // end: marketing
  shortName: "Init",
  twitter: "@kaiyuhsu", // if: init
  url: siteUrl(),
};
