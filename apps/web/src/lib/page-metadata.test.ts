import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { pageMetadata, sitePageImage } from "./page-metadata.ts";
import { siteConfig } from "./site-config.ts";

describe("pageMetadata", () => {
  test("sets the canonical, og:url and both share cards from one path", () => {
    const metadata = pageMetadata({ description: "About it.", path: "/about", title: "About" });

    assert.deepEqual(metadata.alternates, { canonical: "/about" });
    assert.equal(metadata.title, "About");
    assert.ok(metadata.openGraph);
    assert.equal(metadata.openGraph.url, "/about");
    assert.equal(metadata.openGraph.title, "About");
    assert.ok(metadata.twitter);
    assert.equal(metadata.twitter.title, "About");
  });

  test("every image carries its size and alt text", () => {
    const metadata = pageMetadata({
      description: "Pricing.",
      image: { alt: "Pricing card", url: "/og/pricing/image.png" },
      path: "/pricing",
      title: "Pricing",
      type: "article",
    });

    assert.deepEqual(metadata.openGraph?.images, [
      { alt: "Pricing card", height: 630, url: "/og/pricing/image.png", width: 1200 },
    ]);
  });

  // if: marketing
  test("attaches the og:video only when asked", () => {
    const withVideo = pageMetadata({ description: "Home.", path: "/", video: true });
    const withoutVideo = pageMetadata({ description: "About.", path: "/about", title: "About" });

    assert.ok(withVideo.openGraph && "videos" in withVideo.openGraph);
    assert.deepEqual(withVideo.openGraph.videos, [
      {
        height: 630,
        secureUrl: `${siteConfig.url}/og/og.mp4`,
        type: "video/mp4",
        url: `${siteConfig.url}/og/og.mp4`,
        width: 1200,
      },
    ]);
    assert.ok(withoutVideo.openGraph);
    assert.equal("videos" in withoutVideo.openGraph, false);
  });
  // end: marketing

  test("the home page keeps the layout's default title", () => {
    assert.equal("title" in pageMetadata({ description: "Home.", path: "/" }), false);
  });

  // if: legal or marketing
  test("a site page's card lives under /og/pages", () => {
    assert.deepEqual(sitePageImage("/about"), {
      segments: ["about", "image.png"],
      url: "/og/pages/about/image.png",
    });
  });
  // end: legal or marketing
});
