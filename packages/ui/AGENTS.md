# packages/ui

Shared React components in the shadcn monorepo layout. Root `AGENTS.md` holds everything shared; this file is what only matters here.

```
src/
  components/      # primitives + custom shared components, flat, kebab-case
  styles/globals.css
components.json    # style: base-vega (Base UI primitives)
postcss.config.mjs
```

- Add a component with `pnpm dlx shadcn@latest add <component>` from this directory.
- Apps import by explicit path: `@repo/ui/components/<name>`, `@repo/ui/globals.css`, `@repo/ui/postcss.config`. There is no barrel.
- `cn` comes straight from the `cn` package (`components.json` points its `utils` alias there); `@repo/ui` does not re-export it.
- Base UI only: no Radix primitives.
- `exports` names only what exists. Add `./hooks/*` or `./lib/*` in the same commit as the first file under `src/hooks` or `src/lib`.
- Dark styles use the `dark:` variant, which matches `.dark` and everything inside it at zero specificity.
- Reduced motion is one global rule in `globals.css`. Don't add per-component `motion-reduce:` classes.
- This package may not import `@repo/service` or `@repo/db` (lint enforces it).
