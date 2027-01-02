import { Logo } from "@repo/ui/components/logo";
import { DocsLayout } from "fumadocs-ui/layouts/docs";

import { siteConfig } from "#/lib/site-config.ts";
import { source } from "#/lib/source.ts";

const Layout = ({ children }: LayoutProps<"/docs">) => (
  <DocsLayout
    tree={source.pageTree}
    githubUrl="https://github.com/kyh/init"
    nav={{
      title: (
        <>
          <Logo />
          <span className="sr-only">{siteConfig.name}</span>
        </>
      ),
    }}
  >
    {children}
  </DocsLayout>
);

export default Layout;
