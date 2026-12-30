import { Suspense } from "react";

import { PageHeader } from "#/components/header.tsx";
import { orpc, prefetch } from "#/orpc/server.tsx";
import { ScopePage } from "../_components/scope-page.tsx";
import type { useScope } from "../_components/use-scope.ts";
import { TodoList, TodoListSkeleton } from "./_components/todo-list.tsx";

const prefetchTodos = (scope: ReturnType<typeof useScope>) => {
  prefetch(orpc.todo.list.queryOptions({ input: scope }));
};

const Page = (props: PageProps<"/dashboard/[slug]">) => (
  <main className="flex flex-1 flex-col px-5 pb-5">
    <PageHeader>Todos</PageHeader>
    <section className="max-w-4xl space-y-8">
      <Suspense fallback={<TodoListSkeleton />}>
        <ScopePage {...props} prefetchData={prefetchTodos}>
          <TodoList />
        </ScopePage>
      </Suspense>
    </section>
  </main>
);

export default Page;
