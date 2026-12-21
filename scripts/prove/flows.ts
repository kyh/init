import type { Page } from "playwright-core";
import { z } from "zod";

import { mintSignInCode, SEEDED_EMAIL } from "../app-session.ts";
import type { SurfaceName } from "./surfaces.ts";

/** What a flow gets: a page already signed in (unless the flow signs in itself) and the run's ids. */
interface FlowContext {
  readonly page: Page;
  readonly baseUrl: string;
  readonly origin: string;
  readonly slug: string;
  readonly stamp: string;
}

/** One feature an agent can reach directly, and the words on screen that prove it worked. */
export interface Flow {
  readonly summary: string;
  readonly surface: SurfaceName;
  readonly route: string;
  readonly files: readonly string[];
  readonly signsInItself: boolean;
  readonly run: (context: FlowContext) => Promise<readonly string[]>;
}

const SEEN_WITHIN_MS = 15_000;

const see = async (page: Page, text: string) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: SEEN_WITHIN_MS });

  return text;
};

const openHydrated = async (page: Page, url: string) => {
  await page.goto(url, { waitUntil: "networkidle" });
};

const DASHBOARD = "apps/web/src/app/(dashboard)/dashboard/[slug]";

const updateStateSchema = z.object({ status: z.string() });

const sameServerElsewhere = (baseUrl: string) => {
  const url = new URL(baseUrl);

  if (url.hostname === "localhost") {
    url.hostname = "127.0.0.1";
  }

  return url.origin;
};

const SEEDED_TODO = "Read AGENTS.md";

/** Every flow `pnpm prove` can drive, by name. `pnpm prove --list` prints this map. */
export const FLOWS = {
  "device-approve": {
    files: [
      "apps/web/src/app/(auth)/auth/device/_components/device-form.tsx",
      "apps/cli/src/device-sign-in.ts",
    ],
    route: "/auth/device?user_code=<code>",
    run: async ({ baseUrl, page }) => {
      const response = await fetch(`${baseUrl}/api/auth/device/code`, {
        body: new URLSearchParams({ client_id: "init-command" }),
        method: "POST",
      });

      const { user_code: userCode } = z
        .object({ user_code: z.string() })
        .parse(await response.json());

      await openHydrated(page, `${baseUrl}/auth/device?user_code=${userCode}`);
      await page.getByRole("button", { exact: true, name: "Allow" }).click();

      return [await see(page, "All set. Go back to the command")];
    },
    signsInItself: false,
    surface: "web",
    summary: "Approve a command's sign-in code on the site",
  },
  "desktop-shell": {
    files: [
      "apps/desktop/src/main/window.ts",
      "apps/desktop/src/preload/index.ts",
      "apps/web/src/lib/desktop-bridge.ts",
    ],
    route: "/",
    run: async ({ baseUrl, page, slug }) => {
      await openHydrated(page, `${baseUrl}/dashboard/${slug}`);

      const listed = await see(page, SEEDED_TODO);

      const answer = updateStateSchema.parse(
        await page.evaluate("window.desktopBridge.checkForUpdates()"),
      );

      return [listed, `bridge answered checkForUpdates: ${answer.status}`];
    },
    signsInItself: false,
    surface: "desktop",
    summary: "Open the signed-in dashboard in the desktop window and get an answer over its bridge",
  },
  "extension-popup": {
    files: [
      "apps/extension/src/entrypoints/options/app.tsx",
      "apps/extension/src/entrypoints/popup/app.tsx",
      "apps/extension/src/lib/storage.ts",
    ],
    route: "/options.html",
    run: async ({ baseUrl, origin, page }) => {
      const target = sameServerElsewhere(baseUrl);

      await page.getByRole("textbox", { name: "Application URL" }).fill(target);
      await page.getByRole("button", { name: "Save Settings" }).click();
      const saved = await see(page, "Settings saved successfully");

      const popup = await page.context().newPage();

      await popup.goto(`${origin}/popup.html`);

      const shown = await see(popup, target);

      const [opened] = await Promise.all([
        page.context().waitForEvent("page"),
        popup.getByRole("button", { name: "Open Init" }).click(),
      ]);

      await opened.waitForURL((url) => url.origin === target, {
        timeout: SEEN_WITHIN_MS,
      });
      await page.bringToFront();

      return [saved, shown, `opened ${opened.url()}`];
    },
    signsInItself: false,
    surface: "extension",
    summary: "Point the extension at the app from its options, then open the app from its popup",
  },
  "members-invite": {
    files: [
      `${DASHBOARD}/members/_components/invite-members-form.tsx`,
      `${DASHBOARD}/members/_components/invitations-table.tsx`,
    ],
    route: "/dashboard/<slug>/members",
    run: async ({ baseUrl, page, slug, stamp }) => {
      const invite = async (email: string) => {
        await page.getByRole("button", { name: "Invite Members" }).click();
        await page.getByRole("textbox", { name: "Email" }).first().fill(email);
        await page.getByRole("button", { name: "Send Invites" }).click();
      };

      const email = `invitee-${stamp}@example.com`;

      await openHydrated(page, `${baseUrl}/dashboard/${slug}/members`);
      await invite(email);
      const sent = await see(page, "Invitations sent successfully");
      const listed = await see(page, email);
      await invite(email);
      const refused = await see(page, "already invited");

      return [sent, listed, refused];
    },
    signsInItself: false,
    surface: "web",
    summary: "Invite a member, then see the server's own words when inviting them twice",
  },
  "org-rename": {
    files: [`${DASHBOARD}/settings/_components/update-organization-form.tsx`],
    route: "/dashboard/<slug>/settings",
    run: async ({ baseUrl, page, slug, stamp }) => {
      await openHydrated(page, `${baseUrl}/dashboard/${slug}/settings`);
      await page.getByRole("textbox", { name: "Organization Name" }).fill(`Proved org ${stamp}`);
      await page.getByRole("button", { name: "Update Organization" }).click();

      return [await see(page, "Organization successfully updated")];
    },
    signsInItself: false,
    surface: "web",
    summary: "Rename the organization from its settings",
  },
  "sign-in": {
    files: [
      "apps/web/src/app/(auth)/_components/auth-form.tsx",
      "packages/ui/src/components/otp-input.tsx",
    ],
    route: "/auth/login",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/auth/login`);
      await page.getByRole("textbox", { name: "Email" }).fill(SEEDED_EMAIL);
      await page.getByRole("button", { name: "Continue with email" }).click();
      const sent = await see(page, "We sent a");
      await page.locator("input[autocomplete='one-time-code']").fill(mintSignInCode(SEEDED_EMAIL));
      await page.waitForURL(/\/dashboard\//u, { timeout: SEEN_WITHIN_MS });

      return [sent, await see(page, SEEDED_TODO)];
    },
    signsInItself: true,
    surface: "web",
    summary: "Sign in with an emailed code and land on the seeded todos",
  },
  todos: {
    files: [
      `${DASHBOARD}/(home)/_components/todo-list.tsx`,
      `${DASHBOARD}/(home)/_components/use-todos.ts`,
    ],
    route: "/dashboard/<slug>",
    run: async ({ baseUrl, page, slug, stamp }) => {
      const title = `Proved ${stamp}`;

      await openHydrated(page, `${baseUrl}/dashboard/${slug}`);
      await page.getByRole("textbox", { name: "Todo title" }).fill(title);
      await page.getByRole("button", { exact: true, name: "Add" }).click();

      return [await see(page, title)];
    },
    signsInItself: false,
    surface: "web",
    summary: "Add a todo and see it in the list",
  },
} satisfies Record<string, Flow>;

export type FlowName = keyof typeof FLOWS;
