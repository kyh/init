# apps/mobile

Expo app. Root `AGENTS.md` holds everything shared; this file is what only matters here.

## Dependency pins

`nativewind` is exact-pinned to its 5 pre-release line (see `package.json`) because that line is the one that supports the Tailwind major the repo uses; `react-native-css` is exact-pinned to the release nativewind names as its peer, so bump the two together and read nativewind's peer range for the pair. Lift both to ranges once nativewind 5 is its npm `latest` (`npm view nativewind dist-tags`).

The Expo SDK pins the native modules. `update.ignoreDeps` in `pnpm-workspace.yaml` makes `pnpm up --latest -r` skip `expo`, `expo-*`, `@expo/*`, `react-native`, `react-native-*`, `@react-native/*` and `nativewind`; bump the SDK-pinned ones with `npx expo install --fix` during an SDK upgrade. It matches by name only, so the `expo:` catalog rows (`react`, `react-dom`, `typescript`, `@types/react`) are **not** guarded — ignoring them would freeze web too. After a sweep, revert those rows by hand, then run `npx expo install --check` here.

## Verifying

No headless runtime: `pnpm typecheck` and `pnpm build` are the gates, and a real check needs a simulator or device. The app types against `@repo/contract` and may not import `@repo/service` or `@repo/db` (lint enforces it).
