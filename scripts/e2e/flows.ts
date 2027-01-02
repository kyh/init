import type { Page } from "playwright-core";
import { z } from "zod";

import { mintSignInCode, SEEDED_EMAIL } from "../app-session.ts";
import { discoverSignIn, requestSignIn } from "../mcp-sign-in.ts";
import type { AndroidApp } from "./android.ts";
import type { PageSurfaceName } from "./surfaces.ts";

/** What a flow in a browser page gets: the page, signed in unless the flow does that itself. */
interface PageFlowContext {
  readonly page: Page;
  readonly baseUrl: string;
  readonly origin: string;
  readonly dashboard: string;
  readonly stamp: string;
}

// if: mobile
/** What a mobile flow gets: the app on its first launch. */
interface MobileFlowContext {
  readonly app: AndroidApp;
}
// end: mobile

interface FlowBase {
  readonly summary: string;
  readonly route: string;
  readonly files: readonly string[];
}

interface PageFlow extends FlowBase {
  readonly surface: PageSurfaceName;
  readonly signsInItself: boolean;
  readonly run: (context: PageFlowContext) => Promise<readonly string[]>;
}

// if: mobile
interface MobileFlow extends FlowBase {
  readonly surface: "mobile";
  readonly run: (context: MobileFlowContext) => Promise<readonly string[]>;
}
// end: mobile

/** One feature an agent can reach directly, and the words on screen that show it worked. */
export type Flow =
  | MobileFlow // if: mobile
  | PageFlow;

const SEEN_WITHIN_MS = 15_000;

const see = async (page: Page, text: string) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: SEEN_WITHIN_MS });

  return text;
};

const NOT_DEVTOOLS = ":not(.tsqd-parent-container *)";

const CONTROLS_HYDRATED = `(() => {
  const controls = [...document.querySelectorAll("button${NOT_DEVTOOLS}, input${NOT_DEVTOOLS}")];

  return controls.length > 0 && controls.every((control) =>
    Object.keys(control).some((key) => key.startsWith("__reactProps$")));
})()`;

const openHydrated = async (page: Page, url: string) => {
  await page.goto(url);
  await page.waitForFunction(CONTROLS_HYDRATED, undefined, { timeout: SEEN_WITHIN_MS });
};

const DASHBOARD = "apps/web/src/app/(dashboard)/dashboard/[slug]";

const updateStateSchema = z.object({ status: z.string() }); // if: desktop

// if: extension
const sameServerElsewhere = (baseUrl: string) => {
  const url = new URL(baseUrl);

  if (url.hostname === "localhost") {
    url.hostname = "127.0.0.1";
  }

  return url.origin;
};
// end: extension

const SEEDED_TODO = "Read AGENTS.md";

const AUTH_FORM = "apps/web/src/app/(auth)/_components/auth-form.tsx";

const enterCode = async (page: Page, email: string) => {
  const sent = await see(page, "We sent a");
  await page.locator("input[autocomplete='one-time-code']").fill(mintSignInCode(email));

  return sent;
};

const signInThroughForm = async (page: Page, email: string) => {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue with email" }).click();

  return await enterCode(page, email);
};

// if: organizations
type AuthInput = Readonly<Record<string, string | undefined>>;

const postAuth = async (page: Page, baseUrl: string, path: string, data: AuthInput) => {
  const response = await page.request.post(`${baseUrl}/api/auth/${path}`, {
    data,
    headers: { origin: baseUrl },
  });

  if (!response.ok()) {
    throw new Error(`${path} failed: HTTP ${response.status()} ${await response.text()}`);
  }

  return z.looseObject({ id: z.string().optional() }).parse(await response.json());
};
// end: organizations

const MOBILE_SIGN_IN = "apps/mobile/src/components/sign-in-form.tsx"; // if: mobile

const MOBILE_AUTH = "apps/mobile/src/utils/auth.ts"; // if: mobile

// if: mobile
const signInOnMobile = async ({ app }: MobileFlowContext) => {
  await app.tap("name@example.com");
  await app.type(SEEDED_EMAIL);
  await app.tap("Continue with email");
  const sent = await app.see("We sent a");
  await app.tap("Sign-in code");
  await app.type(mintSignInCode(SEEDED_EMAIL));

  return [sent, await app.see("Todos")];
};
// end: mobile

/** Every flow `pnpm e2e` can drive, by name. `pnpm e2e --list` prints this map. */
export const FLOWS = {
  "account-profile": {
    files: ["apps/web/src/app/(dashboard)/dashboard/account/_components/profile-form.tsx"],
    route: "/dashboard/account",
    run: async ({ baseUrl, page, stamp }) => {
      await openHydrated(page, `${baseUrl}/dashboard/account`);
      await page.getByRole("textbox", { name: "Name" }).fill(`E2E ${stamp}`);
      await page.getByRole("button", { name: "Update Profile" }).click();

      return [await see(page, "Profile successfully updated")];
    },
    signsInItself: false,
    surface: "web",
    summary: "Change your display name from the account page",
  },
  // if: mcp
  "app-connect": {
    files: [
      AUTH_FORM,
      "apps/web/src/app/(auth)/auth/consent/page.tsx",
      "apps/web/src/app/(dashboard)/dashboard/account/_components/connected-apps.tsx",
      "apps/web/src/app/mcp/route.ts",
    ],
    route: "/auth/login",
    run: async ({ baseUrl, page, stamp }) => {
      const app = `E2E app ${stamp}`;
      const request = await requestSignIn(await discoverSignIn(baseUrl), app);

      await page.route(`${request.redirectUri}**`, async (route) => {
        await route.fulfill({ body: "Back in the app", contentType: "text/plain" });
      });
      await openHydrated(page, request.url);
      await signInThroughForm(page, SEEDED_EMAIL);
      const asked = await see(page, `Let ${app} use your`);
      await page.getByRole("button", { exact: true, name: "Allow" }).click();
      const returned = await see(page, "Back in the app");

      await openHydrated(page, `${baseUrl}/dashboard/account`);
      await page.getByRole("button", { name: `Disconnect ${app}` }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { exact: true, name: "Disconnect" })
        .click();

      return [asked, returned, await see(page, "App disconnected")];
    },
    signsInItself: true,
    surface: "web",
    summary: "Connect an MCP app: sign in, allow it, then disconnect it on the account page",
  },
  // end: mcp
  // if: billing
  billing: {
    files: [`${DASHBOARD}/billing/page.tsx`, `${DASHBOARD}/billing/_components/billing-plan.tsx`],
    route: "<dashboard>/billing",
    run: async ({ baseUrl, dashboard, page }) => {
      await openHydrated(page, `${baseUrl}${dashboard}/billing`);

      const offer = page.getByText(/Upgrade to Pro|Paid plans aren't available/u);
      await offer.waitFor({ timeout: SEEN_WITHIN_MS });

      return [(await offer.textContent()) ?? "", await see(page, "There are no invoices yet")];
    },
    signsInItself: false,
    surface: "web",
    summary: "See the plan, and the upgrade button once there are Stripe keys",
  },
  // end: billing
  // if: cli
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
  // end: cli
  // if: desktop
  "desktop-shell": {
    files: [
      "apps/desktop/src/main/window.ts",
      "apps/desktop/src/preload/index.ts",
      "apps/web/src/lib/desktop-bridge.ts",
    ],
    route: "/",
    run: async ({ baseUrl, dashboard, page }) => {
      await openHydrated(page, `${baseUrl}${dashboard}`);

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
  // end: desktop
  // if: extension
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
  // end: extension
  // if: organizations
  "invitation-accept": {
    files: [
      "apps/web/src/app/(auth)/auth/invitation/[id]/page.tsx",
      "apps/web/src/app/(auth)/auth/invitation/[id]/_components/invitation-actions.tsx",
      AUTH_FORM,
    ],
    route: "/auth/invitation/<id>",
    run: async ({ baseUrl, page, stamp }) => {
      const email = `joiner-${stamp}@example.com`;

      const { id } = await postAuth(page, baseUrl, "organization/invite-member", {
        email,
        role: "member",
      });

      await page.context().clearCookies();
      await openHydrated(page, `${baseUrl}/auth/invitation/${id}`);
      const sent = await signInThroughForm(page, email);
      const invited = await see(page, "Join ");
      await page.getByRole("button", { name: "Accept invitation" }).click();

      return [sent, invited, await see(page, "Invitation accepted")];
    },
    signsInItself: false,
    surface: "web",
    summary: "Open an invitation signed out, sign in as the invitee and accept it",
  },

  "members-invite": {
    files: [
      `${DASHBOARD}/members/_components/invite-members-form.tsx`,
      `${DASHBOARD}/members/_components/invitations-table.tsx`,
    ],
    route: "<dashboard>/members",
    run: async ({ baseUrl, dashboard, page, stamp }) => {
      const invite = async (email: string) => {
        await page.getByRole("button", { name: "Invite Members" }).click();
        await page.getByRole("textbox", { name: "Email" }).first().fill(email);
        await page.getByRole("button", { name: "Send Invites" }).click();
      };

      const email = `invitee-${stamp}@example.com`;

      await openHydrated(page, `${baseUrl}${dashboard}/members`);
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

  "members-manage": {
    files: [`${DASHBOARD}/members/_components/members-table.tsx`],
    route: "<dashboard>/members",
    run: async ({ baseUrl, page, stamp }) => {
      const post = async (path: string, data: AuthInput) =>
        await postAuth(page, baseUrl, path, data);

      const mate = `mate-${stamp}@example.com`;
      const slug = `team-${stamp}`;

      const signInAs = async (email: string) => {
        await post("sign-in/email-otp", { email, otp: mintSignInCode(email) });
      };

      const openMenu = async () => {
        await page
          .getByRole("row")
          .filter({ hasText: mate })
          .first()
          .getByRole("button", { name: "Open menu" })
          .click();
      };

      const confirm = async (action: string) => {
        await page.getByRole("alertdialog").getByRole("button", { name: action }).click();
      };

      await signInAs(`owner-${stamp}@example.com`);
      const { id: organizationId } = await post("organization/create", { name: slug, slug });

      const { id: invitationId } = await post("organization/invite-member", {
        email: mate,
        organizationId,
        role: "member",
      });

      await post("organization/create", { name: `Other ${stamp}`, slug: `other-${stamp}` });
      const owner = await page.context().cookies();
      await page.context().clearCookies();
      await signInAs(mate);
      await post("organization/accept-invitation", { invitationId });
      await page.context().clearCookies();
      await page.context().addCookies(owner);

      await openHydrated(page, `${baseUrl}/dashboard/${slug}/members`);
      await openMenu();
      await page.getByRole("menuitem", { name: "Change Role" }).press("ArrowRight");
      await page.getByRole("menuitemradio", { name: "admin" }).click();
      await confirm("Change");
      const changed = await see(page, "Member role updated successfully");
      await openHydrated(page, `${baseUrl}/dashboard/${slug}/members`);
      await openMenu();
      await page.getByRole("menuitem", { name: "Remove from Organization" }).click();
      await confirm("Remove");

      return [changed, await see(page, "Member removed successfully")];
    },
    signsInItself: true,
    surface: "web",
    summary: "Change a member's role and remove them, while another organization is the active one",
  },
  // end: organizations
  // if: mobile
  "mobile-sign-in": {
    files: [MOBILE_SIGN_IN, MOBILE_AUTH],
    route: "/sign-in",
    run: async (context) => {
      const signedIn = await signInOnMobile(context);
      await context.app.restart();

      return [...signedIn, `after a restart: ${await context.app.see("Todos")}`];
    },
    surface: "mobile",
    summary: "Sign in to the Android app with an emailed code, and still be in after a restart",
  },

  "mobile-todos": {
    files: [
      "apps/mobile/src/app/index.tsx",
      "apps/mobile/src/components/todo-list.tsx",
      "apps/mobile/src/components/account-menu.tsx",
    ],
    route: "/",
    run: async (context) => {
      const { app } = context;
      const title = `Mobile ${Date.now().toString(36)}`;
      const signedIn = await signInOnMobile(context);

      await app.tap("Add a new todo");
      await app.type(title);
      await app.tap("Add");
      await app.tap(`Mark ${title} as complete`);
      const completed = await app.see(`Mark ${title} as incomplete`);
      await app.tap(`Delete ${title}`);
      await app.tap("Delete");
      await app.gone(title);
      await app.tap("Account menu");
      await app.tap("Log out");

      return [...signedIn, completed, `deleted ${title}`, await app.see("Welcome back")];
    },
    surface: "mobile",
    summary: "Add, complete and delete a todo in the Android app, then log out",
  },
  // end: mobile
  // if: organizations
  "org-rename": {
    files: [
      `${DASHBOARD}/settings/_components/update-organization-form.tsx`,
      `${DASHBOARD}/_components/organization-provider.tsx`,
    ],
    route: "<dashboard>",
    run: async ({ baseUrl, dashboard, page, stamp }) => {
      const openSettings = async () => {
        await page.getByRole("link", { exact: true, name: "Settings" }).click();
      };

      await openHydrated(page, `${baseUrl}${dashboard}`);
      await openSettings();
      await page.getByRole("textbox", { name: "Organization Name" }).fill(`E2E org ${stamp}`);
      await page.getByRole("button", { name: "Update Organization" }).click();
      const updated = await see(page, "Organization successfully updated");

      const changeUrl = async (to: string) => {
        await page.getByRole("textbox", { name: "Organization URL" }).fill(to);
        await page.getByRole("button", { name: "Update Organization" }).click();
        await page.waitForURL(`${baseUrl}/dashboard/${to}/settings`, { timeout: SEEN_WITHIN_MS });
        await page.getByRole("textbox", { name: "Organization URL" }).waitFor();
      };

      await changeUrl(`e2e-${stamp}`);
      await page.goBack();
      await page.waitForURL(`${baseUrl}/dashboard/e2e-${stamp}`, { timeout: SEEN_WITHIN_MS });
      const todo = await see(page, SEEDED_TODO);
      await openSettings();
      await changeUrl(dashboard.slice("/dashboard/".length));

      return [
        updated,
        `Back from the new URL e2e-${stamp} showed ${todo}`,
        "settings still loads after the URL changed back",
      ];
    },
    signsInItself: false,
    surface: "web",
    summary:
      "Rename the organization, change its URL, go back to its todos, then change the URL back",
  },
  // end: organizations
  "page-revisit": {
    files: [
      "apps/web/next.config.ts",
      "apps/web/src/app/(dashboard)/_components/sidebar.tsx",
      `${DASHBOARD}/(home)/page.tsx`,
      // if: organizations
      `${DASHBOARD}/members/page.tsx`,
      // else: "apps/web/src/app/(dashboard)/dashboard/account/page.tsx",
      // end: organizations
    ],
    route: "/dashboard/account",
    run: async ({ baseUrl, page }) => {
      const seeInPage = async (text: string) => {
        await page
          .locator("main")
          .getByText(text)
          .filter({ visible: true })
          .first()
          .waitFor({ timeout: SEEN_WITHIN_MS });
      };

      const open = async (link: string, text: string) => {
        await page.getByRole("link", { exact: true, name: link }).click();
        await seeInPage(text);
      };

      await openHydrated(page, `${baseUrl}/dashboard/account`);
      await open("Members", SEEDED_EMAIL); // if: organizations
      await open("Todos", SEEDED_TODO);
      await page.context().setOffline(true);
      // if: organizations
      await open("Members", SEEDED_EMAIL);
      // else: await page.goBack();
      // else: await seeInPage("Appearance");
      // end: organizations
      await open("Todos", SEEDED_TODO);
      await page.context().setOffline(false);

      return [
        // if: organizations
        `offline, Members still listed ${SEEDED_EMAIL}`,
        // else: "offline, the account page opened",
        // end: organizations
        `offline, Todos still listed ${SEEDED_TODO}`,
      ];
    },
    signsInItself: false,
    surface: "web",
    summary: "Go back to pages already visited with the network off: each shows at once",
  },
  register: {
    files: ["apps/web/src/app/(auth)/auth/register/page.tsx", AUTH_FORM],
    route: "/auth/register",
    run: async ({ baseUrl, page, stamp }) => {
      await openHydrated(page, `${baseUrl}/auth/register`);
      const sent = await signInThroughForm(page, `newcomer-${stamp}@example.com`);
      await page.waitForURL(/\/dashboard(?:\/[^/]+)?$/u, { timeout: SEEN_WITHIN_MS });

      return [sent, await see(page, "You haven't created any todos yet")];
    },
    signsInItself: true,
    surface: "web",
    summary: "Sign up a new address with a code and land in its own empty dashboard",
  },
  "sign-in": {
    files: [
      AUTH_FORM,
      "apps/web/src/app/(dashboard)/_components/sidebar.tsx",
      "packages/ui/src/components/otp-input.tsx",
    ],
    route: "/auth/login",
    run: async ({ baseUrl, page }) => {
      await openHydrated(page, `${baseUrl}/auth/login`);
      const email = page.getByRole("textbox", { name: "Email" });

      await email.fill("nope");
      await email.blur();
      const refused = await see(page, "Invalid email address");
      await email.fill(SEEDED_EMAIL);
      await email.press("Enter");
      const sent = await enterCode(page, SEEDED_EMAIL);
      await page.waitForURL(/\/dashboard(?:\/[^/]+)?$/u, { timeout: SEEN_WITHIN_MS });
      const landed = await see(page, SEEDED_TODO);

      await page
        .getByRole("button", { exact: true, name: SEEDED_EMAIL.slice(0, 1) })
        .press("Enter");
      await page.getByRole("menuitem", { name: "Log out" }).click();
      await page.locator("a[href='/auth/login']").first().click(); // if: marketing
      await page.waitForURL(/\/auth\/login/u, { timeout: SEEN_WITHIN_MS });
      await page.getByRole("textbox", { name: "Email" }).waitFor({ timeout: SEEN_WITHIN_MS });

      return [refused, sent, landed, "signed out to an empty sign-in form"];
    },
    signsInItself: true,
    surface: "web",
    summary:
      "Correct a bad address, sign in with an emailed code, land on the todos, then sign out",
  },
  "todo-finish": {
    files: [
      `${DASHBOARD}/(home)/_components/todo-list.tsx`,
      `${DASHBOARD}/(home)/_components/use-todos.ts`,
    ],
    route: "<dashboard>",
    run: async ({ baseUrl, dashboard, page, stamp }) => {
      const title = `Finish ${stamp}`;

      await openHydrated(page, `${baseUrl}${dashboard}`);
      await page.getByRole("textbox", { name: "Todo title" }).fill(title);
      await page.getByRole("button", { exact: true, name: "Add" }).click();
      await see(page, title);
      const row = page.getByRole("listitem").filter({ hasText: title });

      await row.getByRole("checkbox", { name: "Mark todo as complete" }).click();
      const completed = "Mark todo as incomplete";
      await row.getByRole("checkbox", { name: completed }).waitFor({ timeout: SEEN_WITHIN_MS });
      await page.getByRole("button", { name: `Delete ${title}` }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();

      return [completed, await see(page, "Todo deleted")];
    },
    signsInItself: false,
    surface: "web",
    summary: "Complete a todo, then delete it after confirming",
  },
  todos: {
    files: [
      `${DASHBOARD}/(home)/_components/todo-list.tsx`,
      `${DASHBOARD}/(home)/_components/use-todos.ts`,
    ],
    route: "<dashboard>",
    run: async ({ baseUrl, dashboard, page, stamp }) => {
      const title = `E2E ${stamp}`;

      await openHydrated(page, `${baseUrl}${dashboard}`);
      await page.getByRole("textbox", { name: "Todo title" }).fill(title);
      await page.getByRole("button", { exact: true, name: "Add" }).click();

      return [await see(page, title)];
    },
    signsInItself: false,
    surface: "web",
    summary: "Add a todo and see it in the list",
  },
  // if: marketing
  // if: init
  "home-command": {
    files: ["apps/web/src/app/(marketing)/_components/install-command.tsx"],
    route: "/",
    run: async ({ baseUrl, page }) => {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await openHydrated(page, baseUrl);
      await page.getByRole("button", { name: "Copy" }).click();
      const copied = await see(page, "Copied");
      const command = await page.evaluate("navigator.clipboard.readText()");

      return [copied, await see(page, z.string().min(1).parse(command))];
    },
    signsInItself: true,
    surface: "web",
    summary: "Copy the command that starts a project from the home page",
  },
  // else: "waitlist-join": {
  // else:   files: ["apps/web/src/app/(marketing)/_components/waitlist-form.tsx"],
  // else:   route: "/",
  // else:   run: async ({ baseUrl, page, stamp }) => {
  // else:     await openHydrated(page, baseUrl);
  // else:     const email = page.getByRole("textbox", { name: "Email" });
  // else:     await email.fill("nope");
  // else:     await email.blur();
  // else:     const refused = await see(page, "Invalid email address");
  // else:     await email.fill(`waitlist-${stamp}@example.com`);
  // else:     await email.press("Enter");
  // else:     return [refused, await see(page, "Waitlist joined!")];
  // else:   },
  // else:   signsInItself: true,
  // else:   surface: "web",
  // else:   summary: "Join the waitlist from the home page with Enter, after correcting a bad address",
  // else: },
  // end: init
  // end: marketing
} satisfies Record<string, Flow>;

export type FlowName = keyof typeof FLOWS;
