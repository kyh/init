import { notFound } from "next/navigation";
import { Dither } from "@repo/ui/components/dither";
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
    <DocsPage
      breadcrumb={{ className: "*:text-muted-foreground *:font-normal" }}
      full={page.data.full}
      tableOfContent={{ container: { className: "border-s ps-8" } }}
      toc={toc}
    >
      {/* oxlint-disable-next-line react/no-danger -- JSON-LD must be inline script text; serializeJsonLd escapes `<` */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
      {page.slugs.length === 0 ? (
        <header className="relative -mx-4 -mt-6 border-b px-4 pb-8 md:-mx-6 md:-mt-8 md:px-6 lg:py-20 xl:-mx-8 xl:-mt-14 xl:px-8 xl:py-24">
          <div className="relative -mx-4 mb-8 h-48 border-b md:-mx-6 lg:hidden">
            <Dither align="corner" />
          </div>
          <div className="hidden lg:block">
            <Dither />
          </div>
          <div className="relative lg:max-w-72">
            <DocsTitle className="text-secondary-foreground text-3xl font-medium">
              {page.data.title}
            </DocsTitle>
            <DocsDescription className="mt-4 mb-0 text-base">
              {page.data.description}
            </DocsDescription>
          </div>
        </header>
      ) : (
        <>
          <DocsTitle className="text-secondary-foreground text-2xl font-medium">
            {page.data.title}
          </DocsTitle>
          <DocsDescription className="text-base">{page.data.description}</DocsDescription>
        </>
      )}
      <DocsBody className="[--tw-prose-body:var(--muted-foreground)] prose-headings:font-medium prose-h2:text-xl prose-h3:text-lg [&_:not(pre)>code]:wrap-anywhere md:[&_:not(pre)>code]:text-nowrap [&_td_code]:text-nowrap">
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
