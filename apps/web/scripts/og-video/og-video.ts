import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import tailwind from "@tailwindcss/postcss";
import { chromium } from "playwright-core";
import postcss from "postcss";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { chromiumPath } from "../../../../scripts/env.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { Scene } from "./scene.ts";
import { DURATION, FPS, POSTER_TIME, applyFrame } from "./timeline.ts";

const scriptDir = import.meta.dirname;
const publicDir = path.resolve(scriptDir, "../../public");
const WIDTH = 1200;
const HEIGHT = 630;

const renderScene = async () => {
  const logo = await readFile(path.join(publicDir, "logo.svg"));

  const markup = renderToStaticMarkup(
    createElement(Scene, {
      copy: { description: siteConfig.description, name: siteConfig.name },
      logoUrl: `data:image/svg+xml;base64,${logo.toString("base64")}`,
    }),
  );

  const css = await postcss([tailwind({ base: scriptDir })]).process(
    `@import "@repo/ui/globals.css";\n@source "./scene.ts";\n`,
    { from: path.join(scriptDir, "scene.css") },
  );

  const html = `<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"><style>${css.css}</style><style>html,body{margin:0;background:var(--background)}</style></head><body>${markup}</body></html>`;

  return html;
};

const ffmpeg = (args: string[]) =>
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });

const downscale = `scale=${WIDTH}:${HEIGHT}:flags=lanczos`;

const main = async () => {
  const workDir = await mkdtemp(path.join(tmpdir(), "og-video-"));
  const framesDir = path.join(workDir, "frames");
  await mkdir(framesDir);
  await mkdir(path.join(publicDir, "og"), { recursive: true });

  const html = await renderScene();
  const scenePath = path.join(workDir, "scene.html");
  await writeFile(scenePath, html);

  const executablePath = chromiumPath();
  const browser = await chromium.launch(executablePath === undefined ? {} : { executablePath });

  try {
    const page = await browser.newPage({
      deviceScaleFactor: 2,
      viewport: { height: HEIGHT, width: WIDTH },
    });

    await page.addInitScript("globalThis.__name = (target) => target;");
    await page.goto(`file://${scenePath}`);
    await page.evaluate(async () => await document.fonts.ready);

    const frameCount = DURATION * FPS;

    for (let frame = 0; frame < frameCount; frame += 1) {
      // oxlint-disable-next-line no-await-in-loop -- frames render in order on one page
      await page.evaluate(applyFrame, frame / FPS);
      const name = String(frame).padStart(4, "0");
      // oxlint-disable-next-line no-await-in-loop -- frames render in order on one page
      await page.screenshot({ path: path.join(framesDir, `${name}.png`) });
    }

    await page.evaluate(applyFrame, POSTER_TIME);
    await page.screenshot({ path: path.join(workDir, "poster.png") });
  } finally {
    await browser.close();
  }

  const output = path.join(publicDir, "og", "og.mp4");
  ffmpeg(
    [
      ["-framerate", String(FPS), "-i", path.join(framesDir, "%04d.png"), "-vf", downscale],
      ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-crf", "28"],
      ["-movflags", "+faststart", "-an", output],
    ].flat(),
  );
  ffmpeg(
    [
      ["-i", path.join(workDir, "poster.png"), "-vf", downscale],
      ["-q:v", "3", path.join(publicDir, "og.jpg")],
    ].flat(),
  );
  await rm(workDir, { force: true, recursive: true });
  console.log(`Wrote ${path.relative(process.cwd(), output)} and public/og.jpg`);
};

await main();
