import type { ComponentProps } from "react";
import Link from "next/link";
import type { MDXComponents } from "mdx/types";

import { pageMetadata, sitePageImage } from "#/lib/page-metadata.ts";
import { findSitePage } from "#/lib/source.ts";

const requireSitePage = (path: string) => {
  const page = findSitePage(path);

  if (!page) {
    throw new Error(`No content/pages file for ${path}`);
  }

  return page;
};

export const sitePageMetadata = (path: string) => {
  const { data, url } = requireSitePage(path);

  return pageMetadata({
    description: data.description,
    image: { alt: `${data.title}: ${data.description}`, url: sitePageImage(url).url },
    path: url,
    title: data.title,
    video: true, // if: marketing
  });
};

const components = {
  a: ({ href = "", ...props }: ComponentProps<"a">) => (
    <Link
      {...props}
      className="hover:text-secondary-foreground underline underline-offset-4 transition"
      href={href}
    />
  ),
  h2: ({ children, ...props }: ComponentProps<"h2">) => (
    <h2 {...props} className="text-secondary-foreground mt-10 max-w-2xl text-lg font-medium">
      {children}
    </h2>
  ),
  h3: ({ children, ...props }: ComponentProps<"h3">) => (
    <h3 {...props} className="text-secondary-foreground mt-3 max-w-2xl pt-4 font-medium">
      {children}
    </h3>
  ),
  hr: (props: ComponentProps<"hr">) => <hr {...props} className="border-border mt-10 max-w-2xl" />,
  p: (props: ComponentProps<"p">) => <p {...props} className="mt-3 max-w-2xl" />,
  strong: (props: ComponentProps<"strong">) => (
    <strong {...props} className="text-secondary-foreground font-medium" />
  ),
  table: (props: ComponentProps<"table">) => (
    <div className="mt-3 overflow-x-auto">
      <table {...props} className="w-full min-w-160 border-collapse text-left text-sm" />
    </div>
  ),
  td: (props: ComponentProps<"td">) => (
    <td {...props} className="border-border border p-2 align-top" />
  ),
  th: (props: ComponentProps<"th">) => (
    <th
      {...props}
      className="border-border text-secondary-foreground border p-2 align-top font-medium"
      scope="col"
    />
  ),
  ul: (props: ComponentProps<"ul">) => (
    <ul
      {...props}
      className="mt-3 max-w-2xl list-disc space-y-2 pl-5 [&_ul]:mt-2 [&_ul]:list-[circle]"
    />
  ),
} satisfies MDXComponents;

export const SitePageView = async ({ path }: { path: string }) => {
  const { data } = requireSitePage(path);
  const { body: Body } = await data.load();

  return (
    <section>
      <div className="border-border mx-auto max-w-7xl border-x border-b p-8 lg:py-24">
        <article className="text-foreground/80">
          <h1 className="text-secondary-foreground max-w-2xl text-2xl font-medium text-pretty">
            {data.title}
          </h1>
          <p className="text-muted-foreground mt-3 max-w-2xl">{data.description}</p>
          <div className="[&>:first-child]:mt-10 [&>hr+p]:mt-6 [&>hr+p]:text-sm">
            <Body components={components} />
          </div>
        </article>
      </div>
    </section>
  );
};
