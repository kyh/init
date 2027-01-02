import type { Metadata } from "next";

// if: init
import { InstallCommand } from "#/app/(marketing)/_components/install-command.tsx";
// else: import { WaitlistForm } from "#/app/(marketing)/_components/waitlist-form.tsx";
// end: init
import { Meteors } from "#/app/(marketing)/_components/meteor.tsx";
import { buildHomeGraph, serializeJsonLd } from "#/lib/agent/structured-data.ts";
import { pageMetadata } from "#/lib/page-metadata.ts";
import { siteConfig } from "#/lib/site-config.ts";

export const metadata: Metadata = pageMetadata({
  description: siteConfig.description,
  path: "/",
  video: true, // if: init
});

const jsonLdScript = serializeJsonLd(buildHomeGraph());

const Page = () => (
  <>
    {/* oxlint-disable-next-line react/no-danger -- JSON-LD must be inline script text; serializeJsonLd escapes `<` */}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
    <section>
      <div className="border-border relative mx-auto max-w-7xl border-x border-b p-8 lg:py-32">
        <div className="max-w-2xl">
          <p className="text-muted-foreground font-light">For you and your coding agents</p>
          <h1 className="text-secondary-foreground mt-6 text-2xl font-light text-pretty">
            An AI native starter kit to build, launch, and scale your next project.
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
        <Meteors />
      </div>
    </section>
    <section>
      <div className="border-border mx-auto max-w-7xl border-x border-b">
        <div className="text-secondary-foreground grid grid-cols-1 md:grid-cols-3 md:divide-x">
          <div className="flex h-full flex-col gap-6 p-8">
            <h2>Build</h2>
            <div className="text-muted-foreground space-y-3">
              <p>
                One TypeScript stack, typed end-to-end from database to UI, shipping to web, mobile,
                extension, and desktop.
              </p>
              <p className="text-sm italic">Your first commit is a feature, not plumbing.</p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h2>Launch</h2>
            <div className="text-muted-foreground space-y-3">
              <p>Push to deploy: CI, transactional email, and a production checklist come wired.</p>
              <p className="text-sm italic">
                The distance between working locally and live for users is a git push.
              </p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h2>Scale</h2>
            <div className="text-muted-foreground space-y-3">
              <p>
                Multi-tenant from day one, typed end-to-end, documented by a self-updating agent
                wiki.
              </p>
              <p className="text-sm italic">
                Grow by copying the patterns already there, not rewriting the architecture.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  </>
);

export default Page;
