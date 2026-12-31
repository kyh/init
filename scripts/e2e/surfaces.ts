import { execFileSync } from "node:child_process";
import { chmod, chown, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
// if: desktop
import { _electron, chromium } from "playwright-core";
// else: import { chromium } from "playwright-core";
// end: desktop
import type { Browser, BrowserContext, Page } from "playwright-core";
import { z } from "zod";

import { chromiumPath } from "../env.ts";
import { installAndroidApp } from "./android.ts";

const ROOT = path.resolve(import.meta.dirname, "../.."); // if: desktop or extension
const DESKTOP_DIR = path.join(ROOT, "apps/desktop"); // if: desktop
const EXTENSION_DIR = path.join(ROOT, "apps/extension/.output/chrome-mv3"); // if: extension

const DESKTOP_DEV_ORIGIN = "http://localhost:3000"; // if: desktop

const VIEWPORT = { height: 900, width: 1280 };

/** Where a page flow runs: the site in Chromium, or an app that shows it. */
export type PageSurfaceName =
  | "desktop" // if: desktop
  | "extension" // if: extension
  | "web";

interface Surface {
  readonly page: Page;
  readonly origin: string;
  readonly close: () => Promise<void>;
}

interface Cookie {
  readonly domain: string;
  readonly name: string;
  readonly path: string;
  readonly value: string;
}

interface OpenOptions {
  readonly baseUrl: string;
  readonly clientIp: string;
  readonly cookies: readonly Cookie[] | null;
  readonly route: string;
}

const launchChromium = async <T>(launcher: (executablePath: string | undefined) => Promise<T>) => {
  try {
    return await launcher(chromiumPath());
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(
      `could not launch Chromium (${reason}). ` +
        "Run `pnpm exec playwright-core install chromium-headless-shell`, " +
        "or point E2E_CHROMIUM at a Chromium binary.",
      { cause: error },
    );
  }
};

// if: desktop or extension
const build = (filter: string) => {
  try {
    execFileSync("pnpm", ["--silent", "-F", filter, "build"], { encoding: "utf-8", stdio: "pipe" });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

    throw new Error(`pnpm -F ${filter} build failed: ${reason}`, { cause: error });
  }
};
// end: desktop or extension

const visit = async (page: Page, url: string) => {
  await page.goto(url);
};

const prepare = async (context: BrowserContext, cookies: readonly Cookie[] | null) => {
  if (cookies !== null) {
    await context.addCookies([...cookies]);
  }
};

const headersFor = (clientIp: string) => ({ "x-forwarded-for": clientIp });

const openWeb = async (browser: Browser, { baseUrl, clientIp, cookies, route }: OpenOptions) => {
  const context = await browser.newContext({
    extraHTTPHeaders: headersFor(clientIp),
    viewport: VIEWPORT,
  });

  await prepare(context, cookies);

  const page = await context.newPage();

  await visit(page, `${baseUrl}${route}`);

  return {
    close: async () => {
      await context.close();
    },
    origin: baseUrl,
    page,
  } satisfies Surface;
};

// if: desktop
const electronBinary = () =>
  z.string().parse(createRequire(path.join(DESKTOP_DIR, "package.json"))("electron"));
// end: desktop

const NOBODY = 65_534; // if: desktop

// if: desktop
const unprivilegedElectron = async (binary: string) => {
  const dir = await mkdtemp(path.join(tmpdir(), "e2e-desktop-"));
  const home = path.join(dir, "home");
  const executablePath = path.join(dir, "electron");

  // WARNING: root runs this script, so nobody owns only `home`, never the folder the script is in.
  await chmod(dir, 0o755);
  await mkdir(home);
  await chown(home, NOBODY, NOBODY);
  await writeFile(
    executablePath,
    [
      "#!/bin/sh",
      'for arg do shift; [ "$arg" = --no-sandbox ] || set -- "$@" "$arg"; done',
      "unset XDG_CONFIG_HOME XDG_CACHE_HOME XDG_DATA_HOME XDG_STATE_HOME XDG_RUNTIME_DIR",
      `HOME='${home}' exec setpriv --reuid=${NOBODY} --regid=${NOBODY} --clear-groups -- '${binary}' "$@"`,
      "",
    ].join("\n"),
    { mode: 0o755 },
  );

  return { dir, executablePath };
};

const forget = async (dir: string | null) => {
  if (dir !== null) {
    await rm(dir, { force: true, recursive: true });
  }
};

const electronLauncher = async () => {
  const binary = electronBinary();

  if (process.getuid?.() === 0) {
    return await unprivilegedElectron(binary);
  }

  return { dir: null, executablePath: binary };
};

const openDesktop = async ({ baseUrl, clientIp, cookies, route }: OpenOptions) => {
  if (new URL(baseUrl).origin !== DESKTOP_DEV_ORIGIN) {
    throw new Error(`the desktop shell loads ${DESKTOP_DEV_ORIGIN} in development, not ${baseUrl}`);
  }

  const launcher = await electronLauncher();

  const launch = async () => {
    try {
      return await _electron.launch({
        args: ["--ozone-platform=headless", "--ozone-override-screen-size=1280,900", DESKTOP_DIR],
        executablePath: launcher.executablePath,
      });
    } catch (error) {
      await forget(launcher.dir);

      const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);

      const asNobody =
        launcher.dir === null
          ? ""
          : ` (as root, e2e runs Electron as nobody through setpriv, so setpriv must be installed and uid ${NOBODY} must be able to read ${ROOT})`;

      throw new Error(`could not launch the desktop shell${asNobody}: ${reason}`, { cause: error });
    }
  };

  const app = await launch();

  const close = async () => {
    await app.close();
    await forget(launcher.dir);
  };

  try {
    const page = await app.firstWindow();

    await page.waitForLoadState("load");
    await app.context().setExtraHTTPHeaders(headersFor(clientIp));
    await prepare(app.context(), cookies);

    if (new URL(page.url()).pathname !== route) {
      await visit(page, `${baseUrl}${route}`);
    }

    return { close, origin: baseUrl, page } satisfies Surface;
  } catch (error) {
    await close();

    throw error;
  }
};
// end: desktop

// if: extension
const openExtension = async ({ clientIp, cookies, route }: OpenOptions) => {
  const context = await launchChromium(
    async (executablePath) =>
      await chromium.launchPersistentContext("", {
        args: [`--disable-extensions-except=${EXTENSION_DIR}`, `--load-extension=${EXTENSION_DIR}`],
        executablePath,
        extraHTTPHeaders: headersFor(clientIp),
        viewport: VIEWPORT,
      }),
  );

  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    const origin = `chrome-extension://${new URL(worker.url()).host}`;

    await prepare(context, cookies);

    const page = await context.newPage();

    await visit(page, `${origin}${route}`);

    return {
      close: async () => {
        await context.close();
      },
      origin,
      page,
    } satisfies Surface;
  } catch (error) {
    await context.close();

    throw error;
  }
};
// end: extension

/** Opens flows' surfaces for one run: one Chromium for the web flows, and any app they need. */
export const surfaces = (baseUrl: string) => {
  let browser: Promise<Browser> | null = null;
  let android: ReturnType<typeof installAndroidApp> | null = null; // if: mobile
  const builds = new Map<string, true>(); // if: desktop or extension

  // if: desktop or extension
  const buildOnce = (filter: string) => {
    if (!builds.has(filter)) {
      build(filter);
      builds.set(filter, true);
    }
  };
  // end: desktop or extension

  const sharedBrowser = async () => {
    browser ??= launchChromium(
      async (executablePath) =>
        await chromium.launch(executablePath === undefined ? {} : { executablePath }),
    );

    return await browser;
  };

  const open = async (
    surface: PageSurfaceName,
    route: string,
    cookies: readonly Cookie[] | null,
    clientIp: string,
  ) => {
    const options = { baseUrl, clientIp, cookies, route };

    switch (surface) {
      case "web": {
        const shared = await sharedBrowser();

        return await openWeb(shared, options);
      }

      // if: desktop
      case "desktop": {
        buildOnce("@repo/desktop");

        return await openDesktop(options);
      }
      // end: desktop

      // if: extension
      case "extension": {
        buildOnce("@repo/extension");

        return await openExtension(options);
      }
      // end: extension

      default: {
        return surface satisfies never;
      }
    }
  };

  // if: mobile
  const openMobile = async () => {
    android ??= installAndroidApp(baseUrl);

    const installed = await android;

    await installed.open();

    return installed;
  };

  const uninstallMobile = async () => {
    const installed = await android;

    await installed?.uninstall();
  };
  // end: mobile

  const close = async () => {
    await Promise.allSettled([uninstallMobile()]); // if: mobile

    if (browser !== null) {
      const shared = await browser;

      await shared.close();
    }
  };

  return {
    close,
    open,
    openMobile, // if: mobile
  };
};
