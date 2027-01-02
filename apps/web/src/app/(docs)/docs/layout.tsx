import { DocsLayout } from "fumadocs-ui/layouts/docs";

import { source } from "#/lib/source.ts";
import { DocsHeader, NoTitle } from "./_components/docs-header.tsx";

const GRID_TEMPLATE = `"header header header"
"sidebar toc-popover toc"
"sidebar tabs toc"
"sidebar main toc" 1fr / var(--fd-sidebar-col) minmax(0, 1fr) var(--fd-toc-width)`;

const Layout = ({ children }: LayoutProps<"/docs">) => (
  <DocsLayout
    containerProps={{
      className:
        "mx-auto w-full max-w-7xl border-x [--color-fd-border:var(--border)] dark:[--border:var(--secondary)] max-md:layout:[--fd-header-height:--spacing(14)]",
      style: { gridTemplate: GRID_TEMPLATE },
    }}
    sidebar={{ className: "border-border! bg-transparent!", collapsible: false }}
    slots={{ header: DocsHeader, navTitle: NoTitle }}
    themeSwitch={{ enabled: false }}
    tree={source.pageTree}
  >
    {children}
  </DocsLayout>
);

export default Layout;
