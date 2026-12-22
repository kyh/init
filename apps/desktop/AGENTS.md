# apps/desktop

An Electron shell around the web app, not a second frontend. Root `AGENTS.md` holds everything shared; this file is what only matters here.

## Shape

A main process (`src/main`), a sandboxed preload (`src/preload`) and what the two share (`src/shared/bridge.ts`), bundled by electron-vite and packaged by electron-builder. The window loads `http://localhost:3000` under `pnpm dev:desktop`, which starts the web app beside it (the window retries until it answers), and `WEBAPP_URL` at build time in a package (its default is in `src/main/env.ts`).

## Security boundary

`pinNavigation` (`window.ts`) holds every web contents the app creates: the web app's origin and the OAuth providers load in it, any other web page opens in the browser, a frame loads only an allowed origin, and no page gets a second window, a webview or a device permission. The renderer is `contextIsolation` + `sandbox`, no node.

The preload exposes `window.desktopBridge`, one function per command and event as Electron's context-isolation guide asks, only when the page is the web app's origin, and main answers a command only from the window's main frame on that origin, so an OAuth page gets no IPC. The web app reaches the shell only through `apps/web/src/lib/desktop-bridge.ts`, which parses every answer and event with zod: three update commands, the `update-state` event and the menu's `menu-action`.

## Updates and packaging

Updates stay off until `publish` is configured in `electron-builder.yml`, which makes it write the `app-update.yml` main looks for (`apps/web/content/docs/launch/deployment.mdx`). The shell targets macOS and Windows, not Linux. Releases are packed on the owner's machine, never in CI: `pnpm -F @repo/desktop package`, signed with the Developer ID found there.

## Verifying

The navigation pin is pure (`navigation.ts`) and tested under node. `pnpm prove desktop-shell` builds the shell, launches it through Playwright's Electron driver against `pnpm dev:web`, and proves the window renders the signed-in dashboard and the bridge answers (root `AGENTS.md` → Platform matrix). The macOS menu has no Linux counterpart, so it still needs a human on a Mac.
