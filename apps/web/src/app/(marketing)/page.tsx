import type { Metadata } from "next";

// if: init
import { InstallCommand } from "#/app/(marketing)/_components/install-command.tsx";
// else: import { WaitlistForm } from "#/app/(marketing)/_components/waitlist-form.tsx";
// end: init
import { Dither } from "@repo/ui/components/dither";
import { DitherGradient } from "@repo/ui/components/dither-gradient";
import { buildHomeGraph, serializeJsonLd } from "#/lib/agent/structured-data.ts";
import { pageMetadata } from "#/lib/page-metadata.ts";
import { siteConfig } from "#/lib/site-config.ts";

export const metadata: Metadata = pageMetadata({
  description: siteConfig.description,
  path: "/",
  video: true, // if: init
});

const jsonLdScript = serializeJsonLd(buildHomeGraph());

const PILLARS = [
  {
    description:
      "One TypeScript stack that agents already know. Web, mobile, desktop, and extension, from one codebase.",
    tagline: "You say what to build. Agents follow the patterns.",
    title: "Build",
  },
  {
    description:
      "Types, lint, tests, and real browser runs check the work before it ships. Agents leave screenshots as proof.",
    tagline: "Review the result, not every line.",
    title: "Launch",
  },
  {
    description:
      "Run agents in parallel. Every branch gets its own database, on your machine or in a cloud session.",
    tagline: "Start the next task before the last one is done.",
    title: "Scale",
  },
];

const Page = () => (
  <>
    {/* oxlint-disable-next-line react/no-danger -- JSON-LD must be inline script text; serializeJsonLd escapes `<` */}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
    <section>
      <div className="border-border relative mx-auto max-w-7xl border-x border-b p-8 lg:py-32">
        <div className="border-border relative -mx-8 -mt-8 mb-8 h-56 border-b lg:hidden">
          <Dither align="corner" />
        </div>
        <div className="hidden lg:block">
          <Dither />
        </div>
        <div className="relative max-w-2xl lg:max-w-lg xl:max-w-2xl">
          <p className="text-muted-foreground text-sm">An AI native starter kit</p>
          <h1 className="text-secondary-foreground mt-4 text-3xl font-medium md:text-4xl">
            Ship at agent speed,{" "}
            <span className="text-muted-foreground">without worrying about the code.</span>
          </h1>
          {
            // if: init
          }
          <InstallCommand />
          {
            // else: <WaitlistForm />
          }
          {
            // end: init
          }
        </div>
      </div>
    </section>
    <section>
      <div className="border-border mx-auto max-w-7xl border-x border-b">
        <div className="text-secondary-foreground grid grid-cols-1 md:grid-cols-3 md:divide-x">
          {PILLARS.map(({ description, tagline, title }) => (
            <div key={title} className="group relative flex h-full flex-col gap-6 p-8">
              <DitherGradient />
              <h2 className="relative font-medium">{title}</h2>
              <div className="text-muted-foreground group-hover:text-secondary-foreground relative flex flex-1 flex-col justify-between gap-3 transition-colors duration-500">
                <p>{description}</p>
                <p className="text-sm italic">{tagline}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  </>
);

export default Page;
