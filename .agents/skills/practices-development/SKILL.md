---
name: practices-development
description: What counts as proof that a change works here, and which agent tooling lives in the repo or with the developer. Use before verifying a change end to end, writing a PR's evidence, or adding agent tooling to the repo.
---

# Development practices

Each entry is a convention, where it lives, and the upstream page it follows. Read the page before you build on an entry: the page wins. `AGENTS.md` → Rules that matter says how to add or change one. Install steps, flags and usage stay at the link: point to them, don't copy them here.

## The repo's tooling and the developer's

- The repo commits only what every contributor needs: the `practices-*` skills, <!-- if: init -->the `bootstrap` skill, <!-- end: init -->its own scripts and agent settings. Workflow skills and the browser agent are each developer's choice, installed at user level. `.agents/skills/`, linked from `.claude/skills/` · [skills CLI](https://github.com/vercel-labs/skills)
- A new project starts from the `bootstrap` skill. What a project can have is in its `scripts/features.ts`, and marked in the code: CI makes projects without each feature and runs their checks. `.agents/skills/bootstrap/` · [Skills: supporting files](https://code.claude.com/docs/en/skills#add-supporting-files) <!-- if: init -->
- Recommended, at user level: Matt Pocock's engineering skills, for planning, TDD, debugging and review. [mattpocock/skills](https://github.com/mattpocock/skills)
- Recommended, at user level: a browser agent for exploring the running app by hand. agent-browser by default; any works. [agent-browser](https://github.com/vercel-labs/agent-browser)

## What counts as proof

There are three kinds of test<!-- if: init -->, the same in every kyh repo<!-- end: init -->. Each answers a different question, and a PR passes the ones its change reaches. `AGENTS.md` → Verify a change end-to-end says how to run them.

- **Unit** (`pnpm test`; CI runs it): plain `node --test` on the code itself, with no app running. It is part of `pnpm verify`, the static gate, which passes before every push. [Turborepo: running tasks](https://turborepo.com/docs/crafting-your-repository/running-tasks)
- **Smoke** (`pnpm smoke`; CI runs it): a plain Node script calls the running app over HTTP, with no browser. `scripts/smoke.test.ts` · [Node.js test runner](https://nodejs.org/api/test.html)
- **End-to-end** (`pnpm e2e <flow>`, by hand, never in CI): a change a user can see is driven in the running app, and the PR cites `.evidence/<flow>/`. No flow covers it: add one. `scripts/e2e/` · [Playwright Library](https://playwright.dev/docs/library), [ARIA snapshots](https://playwright.dev/docs/aria-snapshots)
- Desktop is tested by flows too (`surface: "desktop"`), sandbox on, even under root. `scripts/e2e/surfaces.ts` · [Playwright: Electron](https://playwright.dev/docs/api/class-electron) <!-- if: desktop -->
- The extension is tested by flows too (`surface: "extension"`), unpacked in Chromium. `scripts/e2e/surfaces.ts` · [Chrome extensions](https://playwright.dev/docs/chrome-extensions) <!-- if: extension -->
- Mobile is tested by flows too (`surface: "mobile"`), on the Android release build. iOS has no harness, and the PR says it went unchecked. `scripts/e2e/android.ts` · [adb](https://developer.android.com/tools/adb), [UI Automator](https://developer.android.com/training/testing/other-components/ui-automator) <!-- if: mobile -->
