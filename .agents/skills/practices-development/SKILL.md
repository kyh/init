---
name: practices-development
description: How this repo expects work to be done and proved (which tooling lives with the developer, which lives in the repo, and what counts as proof a change works). Use before verifying a change end to end, writing a PR's evidence, or adding agent tooling to the repo.
---

# Development practices

How this repo does it, and where each choice is documented. This file is a pointer: install steps, flags and usage live at the linked source, which stays current. Read them there; don't copy them here.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row points at the file the choice rests on.

## The repo's tooling and the developer's

| Practice                                                                                                                                                                                                                                                                                                                | Where                                               | Upstream                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| The repo commits only what every contributor needs: the `practices-*` skills, the `bootstrap` skill, its own scripts and agent settings. Workflow skills and the browser agent are each developer's choice: install them at user level, never into `.agents/skills/`.                                                   | `.agents/skills/`, `.claude/skills/` (links to it)  | [skills CLI](https://github.com/vercel-labs/skills)                                     |
| A new project starts from the `bootstrap` skill. Its script does what is the same every time, and CI makes a project with it; the agent does the rest. What it can remove is in the skill's own `scripts/targets.ts`, tested against the repo, so a change that breaks a removal updates the target in the same commit. | `.agents/skills/bootstrap/`, `scripts/bootstrap.ts` | [Skills: supporting files](https://code.claude.com/docs/en/skills#add-supporting-files) |
| Recommended: Matt Pocock's engineering skills, for planning, TDD, debugging and review. Install per its README, at user level.                                                                                                                                                                                          | user level                                          | [mattpocock/skills](https://github.com/mattpocock/skills)                               |
| Recommended: a browser agent for exploring the running app by hand, agent-browser by default; any works. Install and drive it per its own docs. Exploring finds a problem; a `pnpm e2e` flow tests the fix.                                                                                                             | user level                                          | [agent-browser](https://github.com/vercel-labs/agent-browser)                           |

## What counts as proof

There are three kinds of test, the same in every kyh repo:

- **Unit** (`pnpm test`, part of `pnpm verify`): plain `node --test` on the code itself, with no app running. CI runs it.
- **Smoke** (`pnpm smoke`): a plain Node script that calls the running app over HTTP, with no browser. CI runs it.
- **End-to-end** (`pnpm e2e`): Playwright drives the running app in a browser and saves screenshots. It is run by hand, never in CI.

Each answers a different question; a PR passes the ones its change reaches.

| Practice                                                                                                                                                                                                                | Where                                               | Upstream                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify` passes before every push: the static CI gate.                                                                                                                                                             | `package.json` `verify`, `.github/workflows/ci.yml` | [Turborepo: running tasks](https://turborepo.com/docs/crafting-your-repository/running-tasks)                                                         |
| `pnpm smoke` passes against a running server: the runtime CI gate, over HTTP with no browser.                                                                                                                           | `scripts/smoke.test.ts`, `.github/workflows/ci.yml` | [Node.js test runner](https://nodejs.org/api/test.html)                                                                                               |
| A change a user can see is tested end to end with `pnpm e2e <flow>`, and the PR cites `.evidence/<flow>/`. No flow covers it: add one. It runs locally, not in CI.                                                      | `scripts/e2e/`                                      | [Playwright Library](https://playwright.dev/docs/library)                                                                                             |
| Desktop is tested by flows too: `surface: "desktop"` opens the shell through the Electron driver, and under root e2e runs it as `nobody` rather than turning its sandbox off.                                           | `scripts/e2e/surfaces.ts`                           | [Playwright: Electron](https://playwright.dev/docs/api/class-electron)                                                                                |
| The extension is tested by flows too: `surface: "extension"` opens it unpacked in Chromium.                                                                                                                             | `scripts/e2e/surfaces.ts`                           | [Chrome extensions](https://playwright.dev/docs/chrome-extensions)                                                                                    |
| Mobile is tested by flows too: `surface: "mobile"` drives the Android release build over adb, on an emulator `pnpm e2e:android` boots or any device adb reaches. iOS has no harness, and the PR says it went unchecked. | `scripts/e2e/android.ts`                            | [Android: adb](https://developer.android.com/tools/adb), [UI Automator](https://developer.android.com/training/testing/other-components/ui-automator) |
