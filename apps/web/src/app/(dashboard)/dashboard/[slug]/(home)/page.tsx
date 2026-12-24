import { Suspense } from "react";

import { PageHeader } from "#/components/header.tsx";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";
import { resolveOrganizationPage } from "../_components/organization-page.ts";
import { TodoList, TodoListSkeleton } from "./_components/todo-list.tsx";

const Todos = async ({ params }: Pick<PageProps<"/dashboard/[slug]">, "params">) => {
  const { slug } = await resolveOrganizationPage(params);
  prefetch(orpc.todo.list.queryOptions({ input: { slug } }));

  return (
    <HydrateClient>
      <TodoList slug={slug} />
    </HydrateClient>
  );
};

const Page = ({ params }: PageProps<"/dashboard/[slug]">) => (
  <main className="flex flex-1 flex-col px-5 pb-5">
    <PageHeader>Todos</PageHeader>
    <section className="max-w-4xl space-y-8">
      <Suspense fallback={<TodoListSkeleton />}>
        <Todos params={params} />
      </Suspense>
    </section>
  </main>
);

export default Page;
