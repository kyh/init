import { Logo } from "@repo/ui/components/logo";
import { DocsLayout } from "fumadocs-ui/layouts/docs";

import { source } from "#/lib/source.ts";

const Layout = ({ children }: LayoutProps<"/docs">) => (
  <DocsLayout
    tree={source.pageTree}
    githubUrl="https://github.com/kyh/init"
    nav={{ title: <Logo /> }}
  >
    {children}
  </DocsLayout>
);

export default Layout;
