# apps/mobile

Expo app. Root `AGENTS.md` holds everything shared; this file is what only matters here.

## Dependency pins

`nativewind` is exact-pinned to the 5.0 pre-release line (`5.0.0-rc.1`) because it's the only Tailwind 4-compatible one; `react-native-css` is exact-pinned to the release that nativewind names as its peer (`3.1.0-rc.1`), so bump the two together. Lift both when nativewind 5 stable ships (see the tracking issue).

The Expo SDK pins the native modules. `update.ignoreDeps` in `pnpm-workspace.yaml` makes `pnpm up --latest -r` skip `expo`, `expo-*`, `@expo/*`, `react-native`, `react-native-*`, `@react-native/*` and `nativewind`; bump the SDK-pinned ones with `npx expo install --fix` during an SDK upgrade. It matches by name only, so the `expo:` catalog rows (`react`, `react-dom`, `typescript`, `@types/react`) are **not** guarded — ignoring them would freeze web too. After a sweep, revert those rows by hand, then run `npx expo install --check` here.

## Verifying

No headless runtime: `pnpm typecheck` and `pnpm build` are the gates, and a real check needs a simulator or device. The app types against `@repo/contract` and may not import `@repo/service` or `@repo/db` (lint enforces it).
