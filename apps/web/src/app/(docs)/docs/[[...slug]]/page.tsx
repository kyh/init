import { notFound } from "next/navigation";
import { createRelativeLink } from "fumadocs-ui/mdx";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";

import { buildDocGraph, serializeJsonLd } from "#/lib/agent/structured-data.ts";
import { pageMetadata } from "#/lib/page-metadata.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { getPageImage, source } from "#/lib/source.ts";
import { getMDXComponents } from "#/mdx-components.tsx";

export const ensureStatic = "navigation";

const Page = async (props: PageProps<"/docs/[[...slug]]">) => {
  const params = await props.params;
  const page = source.getPage(params.slug);

  if (!page) {
    notFound();
  }

  const { body: MDXContent, toc } = await page.data.load();

  const jsonLdScript = serializeJsonLd(
    buildDocGraph({
      description: page.data.description,
      image: getPageImage(page).url,
      lastModified: page.data.modified,
      path: page.url,
      title: page.data.title,
    }),
  );

  return (
    <DocsPage toc={toc} full={page.data.full}>
      {/* oxlint-disable-next-line react/no-danger -- JSON-LD must be inline script text; serializeJsonLd escapes `<` */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDXContent
          components={getMDXComponents({
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
};

export const generateStaticParams = () => source.generateParams();

export const generateMetadata = async (props: PageProps<"/docs/[[...slug]]">) => {
  const params = await props.params;
  const page = source.getPage(params.slug);

  if (!page) {
    notFound();
  }

  return pageMetadata({
    description: page.data.description ?? siteConfig.description,
    image: { alt: `${page.data.title} — ${siteConfig.name} docs`, url: getPageImage(page).url },
    path: page.url,
    title: page.data.title,
    type: "article",
  });
};

export default Page;
