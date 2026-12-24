import { Suspense } from "react";

import { PageHeader } from "#/components/header.tsx";
import { orpc, prefetch } from "#/orpc/server.tsx";
import { OrganizationPage } from "../_components/organization-page.tsx";
import { TodoList, TodoListSkeleton } from "./_components/todo-list.tsx";

const prefetchTodos = (organizationId: string) => {
  prefetch(orpc.todo.list.queryOptions({ input: { organizationId } }));
};

const Page = ({ params }: PageProps<"/dashboard/[slug]">) => (
  <main className="flex flex-1 flex-col px-5 pb-5">
    <PageHeader>Todos</PageHeader>
    <section className="max-w-4xl space-y-8">
      <Suspense fallback={<TodoListSkeleton />}>
        <OrganizationPage params={params} prefetchData={prefetchTodos}>
          <TodoList />
        </OrganizationPage>
      </Suspense>
    </section>
  </main>
);

export default Page;
