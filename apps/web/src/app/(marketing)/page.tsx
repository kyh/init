import type { Metadata } from "next";
import Link from "next/link";

import { Meteors } from "#/app/(marketing)/_components/meteor.tsx";
import { WaitlistForm } from "#/app/(marketing)/_components/waitlist-form.tsx";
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
          <p className="text-muted-foreground text-sm">For you and your coding agents</p>
          <h1 className="text-secondary-foreground mt-4 text-3xl font-medium tracking-tight text-pretty">
            An AI native starter kit to build, launch, and scale your next project.
          </h1>
          <WaitlistForm />
        </div>
        <Meteors />
      </div>
    </section>
    <section>
      <div className="border-border mx-auto max-w-7xl border-x border-b p-8 lg:py-16">
        <div className="max-w-2xl">
          <p className="text-muted-foreground text-sm">Built to be driven by agents</p>
          <h2 className="text-secondary-foreground mt-4 text-xl font-medium text-pretty">
            Clone to running app in one command — then let your agent prove the change works, not
            just typecheck it.
          </h2>
          {
            // if: docs
          }
          <Link
            // if: init
            href="/docs/overview/agent-driven-development"
            // else: href="/docs"
            // end: init
            className="text-muted-foreground hover:text-secondary-foreground mt-6 inline-block text-sm underline underline-offset-4 transition-colors"
          >
            Read the agent workflow →
          </Link>
          {
            // end: docs
          }
        </div>
      </div>
      <div className="border-border mx-auto max-w-7xl border-x border-b">
        <div className="text-secondary-foreground grid grid-cols-1 md:grid-cols-4 md:divide-x">
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Provision</h3>
            <div className="text-muted-foreground space-y-3">
              <p>Postgres, env, schema, and a seeded login stood up with no prompts.</p>
              <p className="font-mono text-sm">pnpm bootstrap --yes</p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Drive</h3>
            <div className="text-muted-foreground space-y-3">
              <p>Your agent clicks through the real web app and keeps screenshots as proof.</p>
              <p className="font-mono text-sm">pnpm e2e todos</p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Sign in</h3>
            <div className="text-muted-foreground space-y-3">
              <p>
                Sign-in is an emailed code. In dev one command prints it, so no inbox is needed.
              </p>
              <p className="font-mono text-sm">pnpm sign-in-code</p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Verify</h3>
            <div className="text-muted-foreground space-y-3">
              <p>One gate — typecheck, lint, format, test — the same checks CI runs.</p>
              <p className="font-mono text-sm">pnpm verify</p>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section>
      <div className="border-border mx-auto max-w-7xl border-x border-b">
        <div className="text-secondary-foreground grid grid-cols-1 md:grid-cols-3 md:divide-x">
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Build</h3>
            <div className="text-muted-foreground space-y-3">
              <p>
                One TypeScript stack, typed end-to-end from database to UI, shipping to web, mobile,
                extension, and desktop.
              </p>
              <p className="text-sm italic">Your first commit is a feature, not plumbing.</p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Launch</h3>
            <div className="text-muted-foreground space-y-3">
              <p>Push to deploy: CI, transactional email, and a production checklist come wired.</p>
              <p className="text-sm italic">
                The distance between working locally and live for users is a git push.
              </p>
            </div>
          </div>
          <div className="flex h-full flex-col gap-6 p-8">
            <h3 className="font-medium">Scale</h3>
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
