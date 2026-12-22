# apps/mobile

Expo app. Root `AGENTS.md` holds everything shared; this file is what only matters here.

## Styling

The app wears the web's design. `src/styles.css` repeats the web's color tokens, because React Native reads no theme class, with one value each, and `src/styles.test.ts` fails when they drift from `packages/ui/src/styles/globals.css`. It is always dark, the web's default (`userInterfaceStyle` in `app.config.ts`). Build a screen from `src/components`, which copy the shape of their namesakes in `packages/ui`.

Expo finds the Tailwind setup by file name: `postcss.config.mjs`, `.js` or `.json`. Any other name is skipped without an error and every `className` silently does nothing. `pnpm -F @repo/mobile build` catches that: it bundles the app for both platforms, then `scripts/check-bundle.ts` fails when a color class used in `src` has no fixed color in the bundle. The export is plain JavaScript so the script can read it (`--no-bytecode`), and unminified because a release gives Hermes unminified code (`--no-minify`); the script then compiles it with the Hermes compiler, so code Hermes can't compile fails here too. The other cause is a token that ends up with two values: it compiles to a runtime variable, and its `/opacity` classes disappear.

## Dependency pins

`nativewind` is exact-pinned to its 5 pre-release line (see `package.json`) because that line is the one that supports the Tailwind major the repo uses; `react-native-css` is exact-pinned to the release nativewind names as its peer, so bump the two together and read nativewind's peer range for the pair. Lift both to ranges once nativewind 5 is its npm `latest` (`npm view nativewind dist-tags`).

The Expo SDK pins the native modules. `update.ignoreDeps` in `pnpm-workspace.yaml` makes `pnpm up --latest -r` skip `expo`, `expo-*`, `@expo/*`, `react-native`, `react-native-*`, `@react-native/*` and `nativewind`; bump the SDK-pinned ones with `npx expo install --fix` during an SDK upgrade. It matches by name only, so the `expo:` catalog rows (`react`, `react-dom`, `typescript`, `@types/react`) are **not** guarded — ignoring them would freeze web too. After a sweep, revert those rows by hand, then run `npx expo install --check` here.

## Verifying

`pnpm typecheck` and `pnpm build` are the static gates, and CI runs both. The build bundles the JavaScript only: it compiles no native code and never starts the app, so touch anything here and test it on Android:

```sh
pnpm e2e:android                       # an emulator, unless adb already reaches a device
pnpm e2e mobile-sign-in mobile-todos   # against pnpm dev:web
```

`scripts/e2e/android.ts` runs `expo prebuild` (the `android/` it writes is ignored), builds the **release** app with Gradle (needs a JDK) and drives it by the words on screen. The release build is the point: it has no Metro and no dev client, so it fails where the shipped app would. It installs under an id of its own (`scripts/e2e/android-overlay`) and is uninstalled after the run, so your own copy on a plugged-in phone keeps its data.

Where the machine has no hardware acceleration (a cloud session), `pnpm e2e:android` falls back to software emulation. It is the same Android, an order of magnitude slower: ten to fifteen minutes to boot, which starts from a wiped device every time, and a few minutes a flow. The emulator holds about 5 GB of memory. iOS has no harness.

The app types against `@repo/contract` and may not import `@repo/service` or `@repo/db` (lint enforces it).
